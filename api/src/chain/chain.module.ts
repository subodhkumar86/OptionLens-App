import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ChainController } from './chain.controller';
import { ChainService } from './chain.service';
import { ChainSnapshot, ChainSnapshotSchema } from './chain.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ChainSnapshot.name, schema: ChainSnapshotSchema },
    ]),
  ],
  controllers: [ChainController],
  providers: [ChainService],
  exports: [ChainService],
})
export class ChainModule {}
