import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export interface ChainRow {
  symbol: string;
  expiry: string;      // YYYY-MM-DD
  strike: number;
  type: 'CE' | 'PE';
  ltp: number;
  bid: number;
  ask: number;
  oi: number;
  iv?: number | null;
}

@Schema({ timestamps: true })
export class ChainSnapshot extends Document {
  @Prop({ required: true })
  userId!: string;

  @Prop({ required: true })
  symbol!: string; // e.g. 'NIFTY'

  @Prop({ required: true })
  expiry!: string; // YYYY-MM-DD

  @Prop({ required: true })
  spot!: number;

  @Prop({ required: true })
  lotSize!: number;

  @Prop({ required: true })
  snapshotTime!: Date;

  @Prop({ type: Array, required: true })
  rows!: ChainRow[];

  @Prop({ type: Object })
  computedResults?: Record<string, unknown>;
}

export const ChainSnapshotSchema = SchemaFactory.createForClass(ChainSnapshot);
