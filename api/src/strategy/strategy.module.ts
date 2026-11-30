import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { StrategyController } from './strategy.controller';
import { StrategyService } from './strategy.service';
import { PrismaModule } from '../prisma/prisma.module';
import { ChainModule } from '../chain/chain.module';
import { ResultSnapshot, ResultSnapshotSchema } from './result-snapshot.schema';

@Module({
  imports: [
    PrismaModule,
    ChainModule,
    MongooseModule.forFeature([
      { name: ResultSnapshot.name, schema: ResultSnapshotSchema },
    ]),
  ],
  controllers: [StrategyController],
  providers: [StrategyService],
})
export class StrategyModule {}
