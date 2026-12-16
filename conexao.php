<?php
// Ajuste se o seu MySQL usar outro usuário ou senha (padrão do XAMPP: root sem senha)
$host = 'localhost';
$usuarioBanco = 'root';
$senhaBanco = '';

session_start(['cookie_httponly' => true, 'cookie_samesite' => 'Lax']);

$pdo = new PDO("mysql:host=$host;dbname=lista_tarefas;charset=utf8mb4", $usuarioBanco, $senhaBanco, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);
