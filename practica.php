<?php
require_once __DIR__ . '/includes/catalogo.php';
$module = buscar_modulo((string)($_GET['modulo'] ?? ''));
$lesson = $module ? buscar_leccion($module, (string)($_GET['seña'] ?? '')) : null;
if (!$module || !$lesson) {
    http_response_code(404);
    $page = 'practica';
    $pageTitle = 'Lección no encontrada';
    require __DIR__ . '/includes/header.php';
    echo '<section class="container error-page"><h1>Lección no encontrada</h1><p>La lección solicitada no está disponible.</p><a class="btn btn-primary" href="modulos.php">Volver a los módulos</a></section>';
    require __DIR__ . '/includes/footer.php';
    exit;
}
$ids = array_column($module['lessons'], 'id');
$position = (int) array_search($lesson['id'], $ids, true);
$total = count($ids);
$prev = $position ? link_practica($module['id'], $ids[$position - 1]) : null;
$next = $position < $total - 1 ? link_practica($module['id'], $ids[$position + 1]) : null;
$page = 'practica';
$pageTitle = 'Practicar ' . $lesson['title'];
require __DIR__ . '/includes/header.php';
?>
<div class="practice-section" id="practice-app"
     data-lesson="<?= e(json_encode($lesson, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT)) ?>"
     data-next="<?= e($next ?? '') ?>">
  <div class="practice-toolbar">
    <div class="practice-heading">
      <a class="practice-back" href="modulos.php?modulo=<?= e($module['id']) ?>" aria-label="Volver a las lecciones de <?= e($module['title']) ?>">←</a>
      <div class="practice-heading-text">
        <div class="practice-kicker"><?= e($module['title']) ?> <span aria-hidden="true">·</span> <?= $position + 1 ?> de <?= $total ?></div>
        <h1><?= $module['id'] === 'abecedario' ? 'Letra ' : '' ?><em><?= e($lesson['title']) ?></em></h1>
      </div>
    </div>
    <div class="practice-toolbar-info">
      <span class="practice-mode"><?= $lesson['kind'] === 'static' ? 'Postura estática' : 'Seña con movimiento' ?></span>
      <span class="practice-instruction">Observa la referencia y reproduce la seña frente a tu cámara.</span>
    </div>
  </div>

  <div class="practice-grid" id="practice-grid">
    <section class="practice-panel reference-panel" aria-label="Referencia de la seña" id="reference-panel">
      <div class="panel-header">
        <div><span class="panel-header-icon" aria-hidden="true">▷</span><strong>Referencia</strong></div>
        <button type="button" id="reference-expand" class="reference-expand" aria-expanded="false" aria-controls="reference-panel" aria-label="Ampliar referencia"><span class="reference-expand-icon" aria-hidden="true">⤢</span><span class="reference-expand-label">Ampliar</span></button>
      </div>
      <div class="reference-stage">
        <?php if ($lesson['video']): ?>
          <video id="reference-video" src="<?= e($lesson['video']) ?>" poster="<?= e('assets/posters/' . pathinfo($lesson['video'], PATHINFO_FILENAME) . '.webp') ?>" playsinline autoplay muted controls loop preload="metadata" aria-label="Video de referencia de <?= e($lesson['title']) ?>"></video>
        <?php else: ?>
          <img id="reference-image" src="<?= e($lesson['thumb'] ?? $lesson['image']) ?>" data-recognition-src="<?= e($lesson['recognitionImage'] ?? $lesson['image']) ?>" alt="Referencia visual de la letra <?= e($lesson['title']) ?>" loading="eager" decoding="async">
        <?php endif ?>
      </div>
      <div class="panel-footer reference-guidance"><?= $lesson['kind'] === 'static' ? 'Mantén la postura durante un instante.' : 'Sigue los movimientos del video.' ?></div>
    </section>

    <section class="practice-panel camera-panel" aria-label="Práctica con cámara">
      <div class="panel-header">
        <div><span class="panel-header-icon panel-header-icon-primary" aria-hidden="true">◎</span><strong>Tu cámara</strong></div>
        <span class="camera-live-indicator" id="camera-indicator"><span></span><span id="camera-indicator-text">Cámara apagada</span></span>
      </div>
      <div class="camera-stage" id="camera-stage">
        <video id="camera-video" autoplay muted playsinline></video>
        <canvas id="overlay" aria-hidden="true"></canvas>
        <div class="camera-placeholder" id="camera-placeholder">
          <div class="placeholder-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3.5"/></svg></div>
          <h2>Todo listo para practicar</h2>
          <p>Activa tu cámara para comenzar el reconocimiento.</p>
          <button type="button" class="btn btn-primary" id="camera-start">Activar cámara <span aria-hidden="true">→</span></button>
        </div>
        <div id="preparing-overlay" class="preparing-overlay hidden" role="status" aria-live="polite"><span class="spinner"></span><strong>Preparando reconocimiento</strong><small id="preparing-label">Cargando el modelo de detección…</small><div class="preparing-meter"><div id="preparing-progress"></div></div></div>
        <div id="success-overlay" class="success-overlay hidden" role="status"><span class="success-large">✓</span><strong>¡Seña completada!</strong><span>Has realizado la práctica correctamente.</span></div>
      </div>
      <div class="panel-footer camera-controls">
        <span><span class="mini-dot" id="hands-dot" aria-hidden="true"></span><span id="hands-label">Esperando cámara</span></span>
        <button type="button" class="icon-text-button" id="toggle-mirror" aria-pressed="true" title="Cambiar orientación de la cámara">⇄ <span>Espejo: sí</span></button>
      </div>
    </section>
  </div>

  <div class="feedback" id="feedback" aria-live="polite">
    <span class="feedback-icon" id="feedback-icon" aria-hidden="true">◎</span>
    <div class="feedback-body"><strong id="feedback-title">Todo listo para comenzar</strong><p id="feedback-text">Activa tu cámara para iniciar la práctica de esta seña.</p></div>
    <div class="feedback-progress"><strong id="feedback-percent">0%</strong><div class="progress-track"><span id="feedback-bar"></span></div></div>
  </div>

  <div class="practice-actions">
    <div class="action-left">
      <a class="btn btn-outline <?= $prev ? '' : 'btn-disabled' ?>" <?= $prev ? 'href="' . e($prev) . '"' : 'aria-disabled="true"' ?>>← <span>Anterior</span></a>
      <button type="button" class="btn btn-outline" id="practice-reset"><span aria-hidden="true">↻</span> <span>Reintentar</span></button>
    </div>
    <div class="action-right">
      <button type="button" class="btn btn-subtle" id="camera-stop" disabled>Apagar cámara</button>
      <?php if ($next): ?>
        <a class="btn btn-primary" href="<?= e($next) ?>" id="next-lesson">Siguiente <span aria-hidden="true">→</span></a>
      <?php else: ?>
        <a class="btn btn-primary" href="modulos.php?modulo=<?= e($module['id']) ?>">Ver lecciones <span aria-hidden="true">→</span></a>
      <?php endif ?>
    </div>
  </div>
</div>
<script type="module" src="assets/js/practice.js?v=6"></script>
<?php require __DIR__ . '/includes/footer.php'; ?>
