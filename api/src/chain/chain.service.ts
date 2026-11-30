import {
  Injectable,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { parse } from 'csv-parse/sync';
import { ChainSnapshot, ChainRow } from './chain.schema';
import { solveIV, timeToExpiry } from '../engine/pricing.engine';

const RISK_FREE_RATE = parseFloat(process.env.RISK_FREE_RATE ?? '0.065');

export interface ValidationError {
  row: number;
  reason: string;
}

@Injectable()
export class ChainService {
  constructor(
    @InjectModel(ChainSnapshot.name)
    private chainModel: Model<ChainSnapshot>,
  ) {}

  async uploadChain(
    userId: string,
    csvBuffer: Buffer,
    symbol: string,
    expiry: string,
    spot: number,
    lotSize: number,
    snapshotTimeStr: string,
  ) {
    const snapshotTime = new Date(snapshotTimeStr);
    if (isNaN(snapshotTime.getTime())) {
      throw new BadRequestException('Invalid snapshotTime format');
    }

    // Validate T > 0
    let T: number;
    try {
      T = timeToExpiry(snapshotTime, expiry);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new BadRequestException(msg);
    }

    // Parse CSV
    let records: Record<string, string>[];
    try {
      records = parse(csvBuffer, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      }) as Record<string, string>[];
    } catch {
      throw new BadRequestException('Failed to parse CSV');
    }

    const errors: ValidationError[] = [];
    const seen = new Set<string>();
    const rows: ChainRow[] = [];

    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      const rowNum = i + 2; // 1-indexed with header

      const strike = parseFloat(rec['strike']);
      const type = (rec['type'] ?? '').toUpperCase() as 'CE' | 'PE';
      const ltp = parseFloat(rec['ltp']);
      const bid = parseFloat(rec['bid']);
      const ask = parseFloat(rec['ask']);
      const oi = parseFloat(rec['oi']);

      if (isNaN(strike) || isNaN(ltp) || isNaN(bid) || isNaN(ask) || isNaN(oi)) {
        errors.push({ row: rowNum, reason: 'Non-numeric value in required column' });
        continue;
      }
      if (!['CE', 'PE'].includes(type)) {
        errors.push({ row: rowNum, reason: `Invalid type "${type}", must be CE or PE` });
        continue;
      }
      if (ltp < 0 || bid < 0 || ask < 0 || oi < 0) {
        errors.push({ row: rowNum, reason: 'Negative price or OI' });
        continue;
      }
      if (bid > ask) {
        errors.push({ row: rowNum, reason: `bid (${bid}) > ask (${ask})` });
        continue;
      }
      const key = `${strike}_${type}`;
      if (seen.has(key)) {
        errors.push({ row: rowNum, reason: `Duplicate strike+type: ${strike} ${type}` });
        continue;
      }
      seen.add(key);

      // Solve IV
      let iv: number | null = null;
      try {
        iv = solveIV(spot, strike, T, RISK_FREE_RATE, ltp, type);
      } catch {
        iv = null;
      }

      rows.push({
        symbol: rec['symbol'] ?? symbol,
        expiry: rec['expiry'] ?? expiry,
        strike,
        type,
        ltp,
        bid,
        ask,
        oi,
        iv,
      });
    }

    if (errors.length > 0 && rows.length === 0) {
      throw new BadRequestException({ message: 'All rows failed validation', errors });
    }

    const doc = await this.chainModel.create({
      userId,
      symbol,
      expiry,
      spot,
      lotSize,
      snapshotTime,
      rows,
    });

    return { id: doc._id, rowCount: rows.length, errors, symbol, expiry, spot, lotSize };
  }

  async listChains(userId: string) {
    return this.chainModel
      .find({ userId })
      .select({ rows: 0 })
      .sort({ createdAt: -1 })
      .lean();
  }

  async getChain(id: string, userId: string) {
    const doc = await this.chainModel.findOne({ _id: id, userId }).lean();
    if (!doc) throw new BadRequestException('Chain not found');
    return doc;
  }
}
