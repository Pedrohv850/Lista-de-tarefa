<?php
function responder($dados, $status = 200) {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($dados);
    exit;
}

try {
    require 'conexao.php';
    $acao = $_GET['acao'] ?? '';

    if ($acao === 'sair') {
        $_SESSION = [];
        session_destroy();
        header('Location: login.html');
        exit;
    }

    // Só aceita POST em JSON (evita envios de formulários de outros sites)
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) {
        responder(['erro' => 'Requisição inválida.'], 400);
    }
    $d = json_decode(file_get_contents('php://input'), true) ?: [];
    $email = strtolower(trim($d['email'] ?? ''));
    $senha = $d['senha'] ?? '';

    if ($acao === 'cadastro') {
        $nome = trim($d['nome'] ?? '');
        if ($nome === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($senha) < 6) {
            responder(['erro' => 'Confira o nome, o e-mail e a senha (mínimo 6 caracteres).'], 422);
        }
        $q = $pdo->prepare('SELECT 1 FROM usuarios WHERE email = ?');
        $q->execute([$email]);
        if ($q->fetch()) responder(['erro' => 'Este e-mail já está cadastrado.'], 409);
        $pdo->prepare('INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)')
            ->execute([$nome, $email, password_hash($senha, PASSWORD_DEFAULT)]);
        responder(['ok' => true]);
    }

    if ($acao === 'login') {
        $q = $pdo->prepare('SELECT id, nome, senha_hash FROM usuarios WHERE email = ?');
        $q->execute([$email]);
        $u = $q->fetch();
        if (!$u || !password_verify($senha, $u['senha_hash'])) {
            responder(['erro' => 'E-mail ou senha incorretos.'], 401);
        }
        session_regenerate_id(true);
        $_SESSION['usuario_id'] = $u['id'];
        $_SESSION['nome'] = $u['nome'];
        responder(['ok' => true]);
    }

    if ($acao === 'salvar') {
        $uid = $_SESSION['usuario_id'] ?? null;
        // O usuário enviado deve ser o da sessão (protege contra outra aba logada em outra conta)
        if (!$uid || (int) ($_GET['usuario'] ?? 0) !== (int) $uid) {
            responder(['erro' => 'Sessão encerrada.'], 401);
        }
        $pdo->beginTransaction();
        $pdo->prepare('DELETE FROM tarefas WHERE usuario_id = ?')->execute([$uid]);
        $t = $pdo->prepare('INSERT INTO tarefas (id, usuario_id, titulo, criado_em) VALUES (?, ?, ?, FROM_UNIXTIME(? / 1000))');
        $s = $pdo->prepare('INSERT INTO subtarefas (id, tarefa_id, texto, prazo, concluida) VALUES (?, ?, ?, ?, ?)');
        foreach ($d as $tarefa) {
            $t->execute([$tarefa['id'], $uid, $tarefa['titulo'], $tarefa['id']]);
            foreach ($tarefa['subtarefas'] as $sub) {
                $s->execute([$sub['id'], $tarefa['id'], $sub['texto'], $sub['prazo'] ?: null, (int) $sub['concluida']]);
            }
        }
        $pdo->commit();
        responder(['ok' => true]);
    }

    responder(['erro' => 'Ação desconhecida.'], 404);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    error_log($e->getMessage());
    responder(['erro' => 'Erro no servidor ou no banco de dados.'], 500);
}
