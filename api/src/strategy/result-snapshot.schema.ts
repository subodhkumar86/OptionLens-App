import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class ResultSnapshot extends Document {
  @Prop({ required: true, index: true })
  strategyId!: string;

  @Prop({ required: true, index: true })
  userId!: string;

  @Prop({ required: true })
  chainId!: string;

  @Prop({ required: true })
  spot!: number;

  @Prop({ required: true })
  timeToExpiry!: number;

  @Prop({ type: [Object], required: true })
  payoffCurve!: Array<{ spot: number; payoff: number }>;

  @Prop({ type: [Object], required: true })
  todayCurve!: Array<{ spot: number; payoff: number }>;

  @Prop({ type: Object, required: true })
  maxProfit!: number | 'Unlimited';

  @Prop({ type: Object, required: true })
  maxLoss!: number | 'Unlimited';

  @Prop({ type: [Number], required: true })
  breakevens!: number[];

  @Prop({ type: Object, required: true })
  netGreeks!: { delta: number; gamma: number; theta: number; vega: number };

  @Prop({ type: [Object], required: true })
  legs!: Array<Record<string, unknown>>;
}

export const ResultSnapshotSchema = SchemaFactory.createForClass(ResultSnapshot);
