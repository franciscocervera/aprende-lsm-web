<?php
require_once __DIR__ . '/includes/catalogo.php';
$modules = modulos();
$current = buscar_modulo((string)($_GET['modulo'] ?? 'abecedario')) ?? $modules[0];
$page = 'modulos'; $pageTitle = 'Explorar lecciones';
require __DIR__ . '/includes/header.php';
?>
<section class="container catalog-section">
  <div class="eyebrow">RUTA DE APRENDIZAJE</div>
  <h1 class="page-title">¿Qué quieres practicar hoy?</h1>
  <p class="page-lead">Selecciona un módulo para descubrir sus lecciones y comenzar a practicar con la cámara.</p>
  <div class="catalog-layout">
    <aside class="catalog-sidebar" aria-label="Módulos disponibles"><h2>Mis módulos</h2>
    <?php foreach ($modules as $m): ?><a class="sidebar-module <?= $m['id']===$current['id']?'active':'' ?>" href="modulos.php?modulo=<?= e($m['id']) ?>" <?= $m['id']===$current['id']?'aria-current="page"':'' ?>><span class="sidebar-icon"><?= $m['id']==='abecedario'?'Aa':($m['id']==='familia'?'⌂':($m['id']==='colores'?'◉':'✳')) ?></span><span class="sidebar-meta"><strong><?= e($m['title']) ?></strong><small><?= count($m['lessons']) ?> lecciones</small></span><span aria-hidden="true">›</span></a><?php endforeach; ?>
    <div class="sidebar-tip"><strong>Consejo</strong><p>Para obtener mejores resultados, practica con buena iluminación y mantén las manos dentro de la cámara.</p></div>
    </aside>
    <div class="catalog-main"><div class="catalog-main-header"><div><span class="eyebrow">MÓDULO SELECCIONADO</span><h2><?= e($current['title']) ?></h2><p><?= e($current['subtitle']) ?></p></div><span class="lesson-count lesson-count-lg"><?= count($current['lessons']) ?> lecciones</span></div>
      <div class="lessons-grid">
      <?php foreach ($current['lessons'] as $index=>$lesson): ?>
        <a class="lesson-card" href="<?= e(link_practica($current['id'],$lesson['id'])) ?>">
          <?php if ($lesson['kind']==='static'): ?><div class="lesson-thumb"><img src="<?= e($lesson['thumb'] ?? $lesson['image']) ?>" alt="Seña de la letra <?= e($lesson['title']) ?>" loading="lazy"></div>
          <?php elseif ($lesson['kind']==='motion'): ?><div class="lesson-thumb"><img src="<?= e($lesson['thumb'] ?? $lesson['image']) ?>" alt="Letra <?= e($lesson['title']) ?>" loading="lazy"><span class="motion-chip">Movimiento</span></div>
          <?php else: ?><div class="lesson-thumb word-thumb"><span><?= e(inicial_leccion($lesson['title'])) ?></span><span class="motion-chip">Video</span></div><?php endif ?>
          <div class="lesson-card-info"><div><small>Lección <?= str_pad((string)($index+1),2,'0',STR_PAD_LEFT) ?></small><h3><?= e($lesson['title']) ?></h3></div><span class="lesson-card-arrow">↗</span></div>
        </a>
      <?php endforeach ?>
      </div>
    </div>
  </div>
</section>
<?php require __DIR__ . '/includes/footer.php'; ?>
