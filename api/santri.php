<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

require_once __DIR__ . '/config.php';

function jsonResponse($data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $pdo = getDatabase();
    $method = $_SERVER['REQUEST_METHOD'];
    $action = $_GET['action'] ?? '';

    if ($method === 'GET') {
        $stmt = $pdo->query('SELECT id, nis, name, gender, class_name AS className, phone, status FROM santri ORDER BY id DESC');
        jsonResponse(['ok' => true, 'items' => $stmt->fetchAll()]);
    }

    if ($method === 'POST' && $action === 'bulk') {
        $body = json_decode(file_get_contents('php://input'), true);
        $items = is_array($body) ? ($body['items'] ?? []) : [];

        $pdo->beginTransaction();
        $stmt = $pdo->prepare('INSERT INTO santri (nis, name, gender, class_name, phone, status) VALUES (?, ?, ?, ?, ?, ?)');

        foreach ($items as $item) {
            $nis = trim((string) ($item['nis'] ?? ''));
            $name = trim((string) ($item['name'] ?? ''));

            if ($nis === '' || $name === '') continue;

            $stmt->execute([
                $nis,
                $name,
                trim((string) ($item['gender'] ?? 'Laki-laki')),
                trim((string) ($item['className'] ?? '')),
                trim((string) ($item['phone'] ?? '')),
                trim((string) ($item['status'] ?? 'Aktif')),
            ]);
        }

        $pdo->commit();
        jsonResponse(['ok' => true]);
    }

    if ($method === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);

        $nis = trim((string) ($body['nis'] ?? ''));
        $name = trim((string) ($body['name'] ?? ''));
        if ($nis === '' || $name === '') {
            jsonResponse(['ok' => false, 'message' => 'NIS dan nama wajib diisi'], 422);
        }

        $stmt = $pdo->prepare('INSERT INTO santri (nis, name, gender, class_name, phone, status) VALUES (?, ?, ?, ?, ?, ?)');
        $stmt->execute([
            $nis,
            $name,
            trim((string) ($body['gender'] ?? 'Laki-laki')),
            trim((string) ($body['className'] ?? '')),
            trim((string) ($body['phone'] ?? '')),
            trim((string) ($body['status'] ?? 'Aktif')),
        ]);

        jsonResponse(['ok' => true, 'id' => (int) $pdo->lastInsertId()], 201);
    }

    if ($method === 'PUT') {
        $body = json_decode(file_get_contents('php://input'), true);
        $id = (int) ($body['id'] ?? 0);
        $nis = trim((string) ($body['nis'] ?? ''));
        $name = trim((string) ($body['name'] ?? ''));

        if ($id <= 0 || $nis === '' || $name === '') {
            jsonResponse(['ok' => false, 'message' => 'Data tidak valid'], 422);
        }

        $stmt = $pdo->prepare('UPDATE santri SET nis = ?, name = ?, gender = ?, class_name = ?, phone = ?, status = ? WHERE id = ?');
        $stmt->execute([
            $nis,
            $name,
            trim((string) ($body['gender'] ?? 'Laki-laki')),
            trim((string) ($body['className'] ?? '')),
            trim((string) ($body['phone'] ?? '')),
            trim((string) ($body['status'] ?? 'Aktif')),
            $id,
        ]);

        jsonResponse(['ok' => true]);
    }

    if ($method === 'DELETE') {
        $body = json_decode(file_get_contents('php://input'), true);
        $id = (int) ($body['id'] ?? 0);
        if ($id <= 0) jsonResponse(['ok' => false, 'message' => 'ID tidak valid'], 422);

        $stmt = $pdo->prepare('DELETE FROM santri WHERE id = ?');
        $stmt->execute([$id]);
        jsonResponse(['ok' => true]);
    }

    jsonResponse(['ok' => false, 'message' => 'Method tidak didukung'], 405);
} catch (PDOException $error) {
    if ($error->errorInfo[1] === 1062) {
        jsonResponse(['ok' => false, 'message' => 'NIS sudah digunakan'], 409);
    }
    jsonResponse(['ok' => false, 'message' => $error->getMessage()], 500);
}
