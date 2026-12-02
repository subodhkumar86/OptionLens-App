import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from './auth/auth.module';
import { ChainModule } from './chain/chain.module';
import { StrategyModule } from './strategy/strategy.module';
import { ExplainModule } from './explain/explain.module';
import { AppController } from './app.controller';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  controllers: [AppController],
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>('MONGODB_URI') ?? 'mongodb://localhost:27017/optionlens',
      }),
    }),
    PrismaModule,
    AuthModule,
    ChainModule,
    StrategyModule,
    ExplainModule,
  ],
})
export class AppModule {}
