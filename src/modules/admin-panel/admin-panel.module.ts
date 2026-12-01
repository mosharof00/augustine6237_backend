import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { WalletModule } from 'src/modules/wallet/wallet.module';
import { ControlPanelController } from './control-panel.controller';
import { ControlPanelService } from './control-panel.service';

@Module({
  imports: [PrismaModule, WalletModule],
  controllers: [ControlPanelController],
  exports: [ControlPanelService],
  providers: [ControlPanelService],
})
export class AdminPanelModule {}
