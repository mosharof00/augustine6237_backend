import { Module } from '@nestjs/common';
import { GamingController } from './gaming.controller';
import { GamingService } from './gaming.service';
import { PrismaModule } from 'src/prisma/prisma.module';
import { BetsModule } from 'src/modules/bets/bets.module';

@Module({
  imports: [PrismaModule, BetsModule],
  controllers: [GamingController],
  providers: [GamingService],
  exports: [GamingService],
})
export class GamingModule {}
