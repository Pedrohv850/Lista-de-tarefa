-- =====================================================
-- Banco de dados da Lista de Tarefas (MySQL 8 ou MariaDB do XAMPP)
-- =====================================================
CREATE DATABASE IF NOT EXISTS lista_tarefas
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;  -- ignora acentos e maiúsculas
USE lista_tarefas;

-- Contas (telas de login e cadastro)
CREATE TABLE usuarios (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    nome        VARCHAR(100) NOT NULL,
    email       VARCHAR(150) NOT NULL UNIQUE,
    senha_hash  VARCHAR(255) NOT NULL,  -- gerar no servidor com bcrypt ou Argon2
    criado_em   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Tarefa: { id, titulo, subtarefas }
CREATE TABLE tarefas (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    usuario_id  BIGINT NOT NULL,
    titulo      VARCHAR(200) NOT NULL,
    criado_em   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE (usuario_id, titulo),  -- sem nomes repetidos por usuário
    CHECK (titulo <> '' AND titulo = TRIM(titulo)),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

-- Subtarefa: { id, texto, prazo, concluida }
CREATE TABLE subtarefas (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    tarefa_id   BIGINT NOT NULL,
    texto       VARCHAR(300) NOT NULL,
    prazo       DATE NULL,  -- NULL = sem prazo
    concluida   BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (tarefa_id, texto),  -- sem nomes repetidos na tarefa
    CHECK (texto <> '' AND texto = TRIM(texto)),
    FOREIGN KEY (tarefa_id) REFERENCES tarefas(id) ON DELETE CASCADE
);

-- Cálculos que o script.js faz (progresso, concluída, prazos)
CREATE VIEW vw_tarefas AS
SELECT t.id, t.usuario_id, t.titulo, t.criado_em,
       COUNT(s.id)                                   AS total_subtarefas,
       COALESCE(SUM(s.concluida), 0)                 AS feitas,
       COALESCE(ROUND(100 * SUM(s.concluida) / COUNT(s.id)), 0) AS progresso,
       (COUNT(s.id) > 0 AND SUM(s.concluida) = COUNT(s.id))     AS concluida,
       MIN(CASE WHEN s.concluida = FALSE THEN s.prazo END)      AS proximo_prazo,
       COALESCE(SUM(s.concluida = FALSE AND s.prazo < CURDATE()), 0) AS vencidas
FROM tarefas t
LEFT JOIN subtarefas s ON s.tarefa_id = t.id
GROUP BY t.id, t.usuario_id, t.titulo, t.criado_em;

-- ---------- Dados de exemplo (pode apagar) ----------
INSERT INTO usuarios (id, nome, email, senha_hash)
VALUES (1, 'Usuário Exemplo', 'exemplo@email.com', 'HASH_DE_EXEMPLO');

INSERT INTO tarefas (id, usuario_id, titulo) VALUES (1, 1, 'Treino');

INSERT INTO subtarefas (tarefa_id, texto, prazo, concluida) VALUES
    (1, 'Aquecimento', NULL, TRUE),
    (1, 'Corrida', '2026-12-25', FALSE);

-- ---------- Consultas do menu "Categorias" (usuário 1) ----------
-- Nome (A–Z)
SELECT * FROM vw_tarefas WHERE usuario_id = 1 ORDER BY titulo;
-- Prazo mais próximo (sem prazo por último)
SELECT * FROM vw_tarefas WHERE usuario_id = 1 ORDER BY proximo_prazo IS NULL, proximo_prazo;
-- Tarefas vencidas primeiro
SELECT * FROM vw_tarefas WHERE usuario_id = 1 ORDER BY vencidas DESC;
-- Recentes
SELECT * FROM vw_tarefas WHERE usuario_id = 1 ORDER BY criado_em DESC;
-- Pendentes (para Concluídas, use concluida = 1)
SELECT * FROM vw_tarefas WHERE usuario_id = 1 AND concluida = 0;
-- Busca pelo nome da tarefa ou da subtarefa
SELECT * FROM vw_tarefas v
WHERE v.usuario_id = 1
  AND (v.titulo LIKE '%corr%' OR EXISTS (
        SELECT 1 FROM subtarefas s WHERE s.tarefa_id = v.id AND s.texto LIKE '%corr%'));
