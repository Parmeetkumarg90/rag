import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import mikroormConfig from './infrastructure/database/config/mikro-orm.config';
import { UploadModule } from './feature/upload/upload.module';
import { AskModule } from './feature/ask/ask.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    MikroOrmModule.forRoot(mikroormConfig),
    UploadModule,
    AskModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
