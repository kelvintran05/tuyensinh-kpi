import { Module } from '@nestjs/common';
import { SettingsController } from './settings.controller';
import { SettingsAdminService } from './settings-admin.service';
import { SettingsCoreModule } from './settings-core.module';

@Module({
  imports: [SettingsCoreModule],
  controllers: [SettingsController],
  providers: [SettingsAdminService],
})
export class SettingsModule {}
