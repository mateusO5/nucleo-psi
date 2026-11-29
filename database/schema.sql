-- =====================================================================
-- NúcleoPsi — Script de criação do banco de dados (MySQL 8.0.16+)
-- Cria o banco, as tabelas, chaves, índices e restrições de integridade.
-- Os nomes de tabelas e colunas são os mesmos usados pelo Prisma, então a
-- API funciona com este script ou com `npm run db:migrate`.
--
-- Uso:  mysql -u root -p < database/schema.sql
--       mysql -u root -p nucleopsi < database/seed.sql
-- =====================================================================

CREATE DATABASE IF NOT EXISTS `nucleopsi`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `nucleopsi`;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `AuditLog`;
DROP TABLE IF EXISTS `Appointment`;
DROP TABLE IF EXISTS `Patient`;
DROP TABLE IF EXISTS `Psychologist`;
DROP TABLE IF EXISTS `User`;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- User: credenciais, perfil de acesso (coluna `role`) e situação.
-- O perfil é um ENUM fixo (ADMIN, PSICOLOGO, ATENDENTE), por isso não há
-- tabela `perfis` separada.
-- ---------------------------------------------------------------------
CREATE TABLE `User` (
  `id`           INT           NOT NULL AUTO_INCREMENT,
  `name`         VARCHAR(191)  NOT NULL,
  `email`        VARCHAR(191)  NOT NULL,
  `passwordHash` VARCHAR(191)  NOT NULL COMMENT 'Hash bcrypt; a senha nunca é armazenada em texto puro',
  `role`         ENUM('ADMIN', 'PSICOLOGO', 'ATENDENTE') NOT NULL,
  `status`       ENUM('ATIVO', 'INATIVO', 'BLOQUEADO')   NOT NULL DEFAULT 'ATIVO',
  `createdAt`    DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`    DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `User_email_key` (`email`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Psychologist: dados profissionais (1:1 com User).
-- ---------------------------------------------------------------------
CREATE TABLE `Psychologist` (
  `id`        INT           NOT NULL AUTO_INCREMENT,
  `userId`    INT           NOT NULL,
  `crp`       VARCHAR(191)  NOT NULL,
  `specialty` VARCHAR(191)  NULL COMMENT 'Área de atuação',
  `phone`     VARCHAR(191)  NULL,
  `bio`       TEXT          NULL,
  `createdAt` DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Psychologist_userId_key` (`userId`),
  UNIQUE KEY `Psychologist_crp_key` (`crp`),
  CONSTRAINT `Psychologist_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Patient: clientes/pacientes. O vínculo com o psicólogo responsável é
-- feito direto pela FK `psychologistId` (1 psicólogo por paciente).
-- Exclusão é evitada: usa-se status INATIVO para manter o histórico.
-- ---------------------------------------------------------------------
CREATE TABLE `Patient` (
  `id`             INT           NOT NULL AUTO_INCREMENT,
  `name`           VARCHAR(191)  NOT NULL,
  `email`          VARCHAR(191)  NULL,
  `phone`          VARCHAR(191)  NULL,
  `birthDate`      DATE          NULL,
  `status`         ENUM('ATIVO', 'INATIVO') NOT NULL DEFAULT 'ATIVO',
  `psychologistId` INT           NOT NULL,
  `createdAt`      DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`      DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `Patient_psychologistId_idx` (`psychologistId`),
  CONSTRAINT `Patient_psychologistId_fkey` FOREIGN KEY (`psychologistId`) REFERENCES `Psychologist` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Appointment: tabela da funcionalidade de inovação (agenda com
-- confirmação manual do atendimento pelo psicólogo).
-- ---------------------------------------------------------------------
CREATE TABLE `Appointment` (
  `id`             INT           NOT NULL AUTO_INCREMENT,
  `patientId`      INT           NOT NULL,
  `psychologistId` INT           NOT NULL,
  `startsAt`       DATETIME(3)   NOT NULL,
  `endsAt`         DATETIME(3)   NOT NULL,
  `status`         ENUM('AGENDADO', 'CONFIRMADO', 'CANCELADO', 'REALIZADO', 'FALTOU') NOT NULL DEFAULT 'AGENDADO',
  `notes`          TEXT          NULL,
  `confirmedById`  INT           NULL,
  `confirmedAt`    DATETIME(3)   NULL,
  `createdAt`      DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`      DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `Appointment_psychologistId_startsAt_idx` (`psychologistId`, `startsAt`),
  KEY `Appointment_patientId_idx` (`patientId`),
  CONSTRAINT `Appointment_patientId_fkey` FOREIGN KEY (`patientId`) REFERENCES `Patient` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Appointment_psychologistId_fkey` FOREIGN KEY (`psychologistId`) REFERENCES `Psychologist` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Appointment_confirmedById_fkey` FOREIGN KEY (`confirmedById`) REFERENCES `User` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `Appointment_period_check` CHECK (`endsAt` > `startsAt`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- AuditLog: registro de ações relevantes (logs_acoes). Não é removido
-- pela aplicação, nem mesmo pelo administrador.
-- ---------------------------------------------------------------------
CREATE TABLE `AuditLog` (
  `id`        INT           NOT NULL AUTO_INCREMENT,
  `userId`    INT           NULL,
  `action`    VARCHAR(191)  NOT NULL,
  `entity`    VARCHAR(191)  NOT NULL,
  `entityId`  INT           NULL,
  `details`   JSON          NULL,
  `createdAt` DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `AuditLog_entity_entityId_idx` (`entity`, `entityId`),
  KEY `AuditLog_createdAt_idx` (`createdAt`),
  CONSTRAINT `AuditLog_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
