import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PrismaService } from '../prisma/prisma.service';
import { ChainService } from '../chain/chain.service';
import { CreateStrategyDto } from './strategy.dto';
import { ResultSnapshot } from './result-snapshot.schema';
import {
  computeStrategy,
  timeToExpiry,
  LegInput,
  solveIV,
} from '../engine/pricing.engine';

const RISK_FREE_RATE = parseFloat(process.env.RISK_FREE_RATE ?? '0.065');

@Injectable()
export class StrategyService {
  constructor(
    private prisma: PrismaService,
    private chainService: ChainService,
    @InjectModel(ResultSnapshot.name)
    private resultSnapshotModel: Model<ResultSnapshot>,
  ) {}

  async create(userId: string, dto: CreateStrategyDto) {
    // Load chain to get spot, lotSize, snapshotTime
    const chain = await this.chainService.getChain(dto.chainId, userId);

    const strategy = await this.prisma.strategy.create({
      data: {
        name: dto.name,
        userId,
        chainId: dto.chainId,
        legs: {
          create: dto.legs.map((l) => ({
            side: l.side,
            optionType: l.optionType,
            strike: l.strike,
            lots: l.lots,
            premium: l.premium,
          })),
        },
      },
      include: { legs: true },
    });

    // Compute results immediately
    const result = await this.computeResults(strategy.id, userId);
    return result;
  }

  async list(userId: string) {
    return this.prisma.strategy.findMany({
      where: { userId },
      include: { legs: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async get(id: string, userId: string) {
    const strategy = await this.prisma.strategy.findFirst({
      where: { id, userId },
      include: { legs: true },
    });
    if (!strategy) throw new NotFoundException('Strategy not found');
    return strategy;
  }

  async computeResults(strategyId: string, userId: string) {
    const strategy = await this.prisma.strategy.findFirst({
      where: { id: strategyId, userId },
      include: { legs: true },
    });
    if (!strategy) throw new NotFoundException('Strategy not found');

    const chain = await this.chainService.getChain(strategy.chainId, userId);

    let T: number;
    try {
      T = timeToExpiry(new Date(chain.snapshotTime), chain.expiry);
    } catch {
      T = 0;
    }

    const legInputs: LegInput[] = strategy.legs.map((leg) => {
      // Look up IV from the chain
      const chainRow = (chain.rows as Array<{ strike: number; type: string; ltp: number; iv?: number | null }>).find(
        (r) => r.strike === leg.strike && r.type === leg.optionType,
      );
      let iv: number | null = chainRow?.iv ?? null;

      // If chain doesn't have IV, solve it
      if (iv == null && T > 0) {
        iv = solveIV(chain.spot, leg.strike, T, RISK_FREE_RATE, leg.premium, leg.optionType as 'CE' | 'PE');
      }

      return {
        strike: leg.strike,
        type: leg.optionType as 'CE' | 'PE',
        side: leg.side as 'BUY' | 'SELL',
        premium: leg.premium,
        lots: leg.lots,
        iv,
      };
    });

    const result = computeStrategy(chain.spot, legInputs, chain.lotSize, T, RISK_FREE_RATE);

    // Persist computed result snapshot in MongoDB
    await this.resultSnapshotModel.findOneAndUpdate(
      { strategyId: strategy.id, userId },
      {
        strategyId: strategy.id,
        userId,
        chainId: strategy.chainId,
        spot: chain.spot,
        timeToExpiry: T,
        ...result,
      },
      { upsert: true, new: true },
    );

    return {
      strategy,
      chain: {
        spot: chain.spot,
        lotSize: chain.lotSize,
        expiry: chain.expiry,
        snapshotTime: chain.snapshotTime,
      },
      T,
      ...result,
    };
  }

  async delete(id: string, userId: string) {
    const strategy = await this.prisma.strategy.findFirst({ where: { id, userId } });
    if (!strategy) throw new NotFoundException('Strategy not found');
    await this.prisma.strategy.delete({ where: { id } });
    return { deleted: true };
  }

  // Presets
  getPresets() {
    return {
      longStraddle: {
        name: 'Long Straddle',
        description: 'Buy ATM call and put at same strike',
        legs: [
          { side: 'BUY', optionType: 'CE', strike: null, lots: 1 },
          { side: 'BUY', optionType: 'PE', strike: null, lots: 1 },
        ],
      },
      bullCallSpread: {
        name: 'Bull Call Spread',
        description: 'Buy lower strike call, sell higher strike call',
        legs: [
          { side: 'BUY', optionType: 'CE', strike: null, lots: 1 },
          { side: 'SELL', optionType: 'CE', strike: null, lots: 1 },
        ],
      },
      ironCondor: {
        name: 'Iron Condor',
        description: 'Sell OTM put spread + sell OTM call spread',
        legs: [
          { side: 'BUY', optionType: 'PE', strike: null, lots: 1 },
          { side: 'SELL', optionType: 'PE', strike: null, lots: 1 },
          { side: 'SELL', optionType: 'CE', strike: null, lots: 1 },
          { side: 'BUY', optionType: 'CE', strike: null, lots: 1 },
        ],
      },
    };
  }
}
