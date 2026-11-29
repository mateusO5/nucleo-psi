-- =====================================================================
-- NúcleoPsi — Dados fictícios para demonstração (executar após schema.sql)
-- TODOS os dados abaixo são inventados. Senha de todos os usuários: senha123
-- (armazenada como hash bcrypt). Datas dos atendimentos são relativas a hoje.
-- =====================================================================
USE `nucleopsi`;

SET @senha := '$2b$10$PXeusHN9KZHh85Oc5Za5au1.pGXoBmChH5QjrfVFNYZQDkeKFVYhe';

-- Usuários (1 = administrador, 2 = atendente, 3 a 10 = psicólogos)
INSERT INTO `User` (`id`,`name`,`email`,`passwordHash`,`role`,`status`) VALUES
  (1,'Administrador','admin@nucleopsi.com',@senha,'ADMIN','ATIVO'),
  (2,'Atendente Demo','atendente@nucleopsi.com',@senha,'ATENDENTE','ATIVO'),
  (3,'Ana Souza','ana@nucleopsi.com',@senha,'PSICOLOGO','ATIVO'),
  (4,'Bruno Lima','bruno@nucleopsi.com',@senha,'PSICOLOGO','ATIVO'),
  (5,'Camila Nogueira','camila.nogueira.demo@example.com',@senha,'PSICOLOGO','ATIVO'),
  (6,'Rafael Martins','rafael.martins.demo@example.com',@senha,'PSICOLOGO','ATIVO'),
  (7,'Mariana Costa','mariana.costa.demo@example.com',@senha,'PSICOLOGO','ATIVO'),
  (8,'Felipe Andrade','felipe.andrade.demo@example.com',@senha,'PSICOLOGO','ATIVO'),
  (9,'Larissa Ribeiro','larissa.ribeiro.demo@example.com',@senha,'PSICOLOGO','ATIVO'),
  (10,'Eduardo Ferreira','eduardo.ferreira.demo@example.com',@senha,'PSICOLOGO','ATIVO');

-- Psicólogos (psicólogo N usa o usuário N+2)
INSERT INTO `Psychologist` (`id`,`userId`,`crp`,`specialty`,`phone`,`bio`) VALUES
  (1,3,'CRP 06/11111','Psicologia Clínica','+55 (11) 00000-0001','Atuação em psicoterapia para adultos, com foco em autoconhecimento, saúde emocional e desenvolvimento de estratégias para o cotidiano.'),
  (2,4,'CRP 06/22222','Neuropsicologia','+55 (11) 00000-0002','Experiência em avaliação neuropsicológica e acompanhamento de pessoas em diferentes fases da vida, com atenção às necessidades individuais.'),
  (3,5,'CRP 06/90001','Terapia Cognitivo-Comportamental','+55 (11) 00000-0003','Atendimento psicológico para adultos, com abordagem cognitivo-comportamental e planejamento colaborativo dos objetivos terapêuticos.'),
  (4,6,'CRP 06/90002','Psicologia Infantil','+55 (11) 00000-0004','Atuação com crianças e orientação familiar, valorizando o desenvolvimento, a escuta e a colaboração com a rede de cuidado.'),
  (5,7,'CRP 06/90003','Psicologia Organizacional','+55 (11) 00000-0005','Trabalho com desenvolvimento profissional, relações no ambiente de trabalho e promoção de práticas organizacionais saudáveis.'),
  (6,8,'CRP 06/90004','Terapia de Casal e Família','+55 (11) 00000-0006','Atendimento a casais e famílias, com foco em comunicação, convivência e construção conjunta de acordos e recursos.'),
  (7,9,'CRP 06/90005','Psicologia Hospitalar','+55 (11) 00000-0007','Atuação em contextos de saúde, oferecendo acolhimento psicológico e suporte emocional a pacientes e familiares.'),
  (8,10,'CRP 06/90006','Psicologia do Esporte','+55 (11) 00000-0008','Acompanhamento psicológico de pessoas envolvidas com atividade física e esporte, com atenção ao bem-estar e à preparação mental.');

-- Pacientes (e-mails em example.com; telefones de teste não discáveis)
INSERT INTO `Patient` (`id`,`name`,`email`,`phone`,`birthDate`,`status`,`psychologistId`) VALUES
  (1,'Carla Mendes','carla@example.com','+55 (11) 00000-0101','1992-04-18','ATIVO',1),
  (2,'Diego Alves','diego@example.com','+55 (11) 00000-0102','1987-09-03','ATIVO',1),
  (3,'Elisa Rocha','elisa@example.com','+55 (11) 00000-0103','1998-12-21','ATIVO',2),
  (4,'Marina Costa','marina.costa.demo@example.com','+55 (11) 00000-0104','1990-06-11','ATIVO',3),
  (5,'Pedro Henrique','pedro.henrique.demo@example.com','+55 (11) 00000-0105','1984-02-27','ATIVO',4),
  (6,'Beatriz Almeida','beatriz.almeida.demo@example.com','+55 (11) 00000-0106','2014-08-09','ATIVO',4),
  (7,'Lucas Carvalho','lucas.carvalho.demo@example.com','+55 (11) 00000-0107','1995-11-14','ATIVO',5),
  (8,'Sofia Oliveira','sofia.oliveira.demo@example.com','+55 (11) 00000-0108','2017-03-25','ATIVO',4),
  (9,'Gabriel Santos','gabriel.santos.demo@example.com','+55 (11) 00000-0109','1989-07-06','ATIVO',6),
  (10,'Isabela Fernandes','isabela.fernandes.demo@example.com','+55 (11) 00000-0110','1993-10-30','ATIVO',1),
  (11,'Matheus Rodrigues','matheus.rodrigues.demo@example.com','+55 (11) 00000-0111','1982-01-19','ATIVO',7),
  (12,'Valentina Barros','valentina.barros.demo@example.com','+55 (11) 00000-0112','2012-05-02','ATIVO',3),
  (13,'Thiago Monteiro','thiago.monteiro.demo@example.com','+55 (11) 00000-0113','1997-03-16','ATIVO',8),
  (14,'Renata Carvalho','renata.carvalho.demo@example.com','+55 (11) 00000-0114','1986-12-08','ATIVO',2),
  (15,'Andréa Lima','andrea.lima.demo@example.com','+55 (11) 00000-0115','1979-04-23','ATIVO',6),
  (16,'João Pedro Silva','joao.pedro.demo@example.com','+55 (11) 00000-0116','2000-09-12','INATIVO',5);

-- Atendimentos: 2 por paciente ativo, sem sobreposição por psicólogo.
-- Sessões de 50 minutos; confirmados trazem quem confirmou (usuário do psicólogo).
INSERT INTO `Appointment` (`patientId`,`psychologistId`,`startsAt`,`endsAt`,`status`,`confirmedById`,`confirmedAt`) VALUES
  (1,1,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (1,1,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'), INTERVAL 50 MINUTE),'CANCELADO',NULL,NULL),
  (2,1,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'), INTERVAL 50 MINUTE),'CONFIRMADO',3,NOW(3)),
  (2,1,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 15 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 15 DAY), '09:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (3,2,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (3,2,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (4,3,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'), INTERVAL 50 MINUTE),'CONFIRMADO',5,NOW(3)),
  (4,3,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (5,4,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (5,4,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (6,4,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'), INTERVAL 50 MINUTE),'CONFIRMADO',6,NOW(3)),
  (6,4,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 15 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 15 DAY), '09:00:00'), INTERVAL 50 MINUTE),'CANCELADO',NULL,NULL),
  (7,5,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (7,5,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (8,4,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '09:00:00'), INTERVAL 50 MINUTE),'CONFIRMADO',6,NOW(3)),
  (8,4,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 16 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 16 DAY), '14:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (9,6,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (9,6,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (10,1,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '09:00:00'), INTERVAL 50 MINUTE),'CONFIRMADO',3,NOW(3)),
  (10,1,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 16 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 16 DAY), '14:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (11,7,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (11,7,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'), INTERVAL 50 MINUTE),'CANCELADO',NULL,NULL),
  (12,3,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'), INTERVAL 50 MINUTE),'CONFIRMADO',5,NOW(3)),
  (12,3,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 15 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 15 DAY), '09:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (13,8,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '09:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (13,8,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (14,2,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'), INTERVAL 50 MINUTE),'CONFIRMADO',4,NOW(3)),
  (14,2,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 15 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 15 DAY), '09:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (15,6,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL),
  (15,6,TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 15 DAY), '09:00:00'),DATE_ADD(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 15 DAY), '09:00:00'), INTERVAL 50 MINUTE),'AGENDADO',NULL,NULL);

-- Registros de auditoria de exemplo (logs_acoes)
INSERT INTO `AuditLog` (`userId`,`action`,`entity`,`entityId`,`details`,`createdAt`) VALUES
  (1,'LOGIN','User',1,NULL,DATE_SUB(NOW(3), INTERVAL 3 HOUR)),
  (1,'PSYCHOLOGIST_CREATE','Psychologist',8,JSON_OBJECT('crp','CRP 06/90006'),DATE_SUB(NOW(3), INTERVAL 170 MINUTE)),
  (2,'LOGIN','User',2,NULL,DATE_SUB(NOW(3), INTERVAL 2 HOUR)),
  (2,'PATIENT_CREATE','Patient',16,JSON_OBJECT('name','João Pedro Silva'),DATE_SUB(NOW(3), INTERVAL 110 MINUTE)),
  (2,'APPOINTMENT_CREATE','Appointment',1,NULL,DATE_SUB(NOW(3), INTERVAL 100 MINUTE)),
  (3,'LOGIN','User',3,NULL,DATE_SUB(NOW(3), INTERVAL 1 HOUR)),
  (3,'APPOINTMENT_STATUS','Appointment',2,JSON_OBJECT('from','AGENDADO','to','CONFIRMADO'),DATE_SUB(NOW(3), INTERVAL 50 MINUTE));
