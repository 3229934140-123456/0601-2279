import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.setGlobalPrefix('api/v1');

  const config = new DocumentBuilder()
    .setTitle('人力资源管理 - 请休假系统')
    .setDescription('企业员工请休假管理后端服务，支持假额管理、请假申请、审批流转、余额校验、日历查询等功能')
    .setVersion('1.0.0')
    .addTag('员工假额', '年假和调休余额查询与管理')
    .addTag('请假申请', '请假提交、撤回、取消')
    .addTag('审批流转', '主管审批、审批意见记录')
    .addTag('余额校验', '余额校验、节假日校验、排班校验')
    .addTag('日历查询', '节假日、在休人员查询')
    .addTag('报表统计', '休假明细、月度缺勤汇总、待办提醒')
    .addTag('审计日志', '变更记录查询')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  app.enableCors();

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`HR Leave Management System is running on http://localhost:${port}`);
  console.log(`API Documentation available at http://localhost:${port}/api/docs`);
}

bootstrap();
