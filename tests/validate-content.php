<?php
require_once __DIR__ . '/../includes/catalogo.php';
$modules = modulos();
$errors = [];
foreach ($modules as $module) {
    foreach ($module['lessons'] as $lesson) {
        $path = __DIR__ . '/../' . ($lesson['kind'] === 'static' ? $lesson['image'] : $lesson['video']);
        if (!is_file($path)) $errors[] = "Falta el recurso de {$lesson['id']}: $path";
    }
}
$model = __DIR__ . '/../assets/model/hand_landmarker.task';
if (!is_file($model) || filesize($model) < 1000000) $errors[] = 'El modelo MediaPipe no está disponible.';
$status = json_decode(file_get_contents(__DIR__ . '/../data/reference-status.json'), true);
foreach ($status['precomputed'] as $name) {
    $file = __DIR__ . '/../assets/references/' . $name . '.json';
    $ref = is_file($file) ? json_decode(file_get_contents($file), true) : null;
    if (!$ref || count($ref['keys'] ?? []) < 4) $errors[] = "Referencia incompleta para $name.";
}
if ($errors) {fwrite(STDERR, implode("\n", $errors) . "\n");exit(1);}
echo 'OK: ' . array_sum(array_column($modules, 'count')) . ' lecciones, ' . count($status['precomputed']) . ' referencias preparadas y ' . count($status['onDemand']) . " con preparación inicial.\n";
