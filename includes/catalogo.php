<?php
declare(strict_types=1);

function catalogo(): array {
    static $cached = null;
    if ($cached === null) {
        $data = file_get_contents(__DIR__ . '/../data/lessons.json');
        $cached = json_decode($data ?: '', true, 512, JSON_THROW_ON_ERROR);
    }
    return $cached;
}

function thumb_path(string $imagePath): string {
    $info = pathinfo($imagePath);
    return ($info['dirname'] !== '.' ? $info['dirname'] . '/' : '') . 'thumbs/' . $info['filename'] . '.webp';
}

function abecedario(): array {
    $letters = preg_split('//u', 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ', -1, PREG_SPLIT_NO_EMPTY);
    $mapping = ['Ñ' => 'enye'];
    $dynamic = ['J' => 'letra_j', 'K' => 'letra_k', 'Ñ' => 'letra_enye', 'Q' => 'letra_q', 'X' => 'letra_x', 'Z' => 'letra_z'];
    return array_map(static function ($letter) use ($mapping, $dynamic) {
        $name = $mapping[$letter] ?? strtolower($letter);
        $image = 'assets/images/sign_' . $name . '.jpeg';
        return [
            'id' => 'letra_' . $name, 'title' => $letter, 'kind' => isset($dynamic[$letter]) ? 'motion' : 'static',
            'image' => $image,
            'thumb' => thumb_path($image),
            'recognitionImage' => $image,
            'video' => isset($dynamic[$letter]) ? 'assets/videos/' . $dynamic[$letter] . '.mp4' : null,
        ];
    }, $letters);
}

function modulos(): array {
    $all = [['id' => 'abecedario', 'title' => 'Abecedario', 'subtitle' => 'Aprende las letras de la A a la Z, incluida la Ñ.', 'count' => 27, 'slug' => 'letras', 'cover' => thumb_path('assets/images/sign_a.jpeg'), 'lessons' => abecedario()]];
    foreach (catalogo()['modules'] as $module) {
        if (empty($module['lessons'])) continue;
        $lessons = array_map(static function ($item) {
            return [
                'id' => $item['id'], 'title' => $item['title'], 'kind' => 'word', 'video' => 'assets/videos/' . $item['video'] . '.mp4',
                'tolerance' => $item['tolerance'] ?? [], 'validation' => $item['validation'] ?? [],
                'recoverSparseMotion' => $item['recoverSparseMotion'] ?? false,
            ];
        }, $module['lessons']);
        $all[] = ['id' => $module['id'], 'title' => $module['title'], 'subtitle' => match ($module['id']) { 'familia' => 'Reconoce palabras y relaciones familiares.', 'colores' => 'Aprende los colores y sus variaciones en LSM.', default => 'Practica expresiones para comunicarte.' }, 'count' => count($lessons), 'slug' => match ($module['id']) { 'familia' => 'familia', 'colores' => 'colores', default => 'saludos' }, 'cover' => null, 'lessons' => $lessons];
    }
    return $all;
}

function buscar_modulo(string $id): ?array {
    foreach (modulos() as $module) if ($module['id'] === $id) return $module;
    return null;
}

function buscar_leccion(array $module, string $id): ?array {
    foreach ($module['lessons'] as $lesson) if ($lesson['id'] === $id) return $lesson;
    return null;
}

function e(string $value): string { return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function link_practica(string $module, string $lesson): string {
    return 'practica.php?modulo=' . rawurlencode($module) . '&seña=' . rawurlencode($lesson);
}

function inicial_leccion(string $title): string {
    return preg_match('/\p{L}/u', $title, $match) ? strtoupper($match[0]) : "?";
}
