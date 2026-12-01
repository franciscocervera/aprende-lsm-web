<?php
require_once __DIR__ . '/includes/catalogo.php';
$page = 'inicio';
$pageTitle = 'Aprende Lengua de Señas Mexicana';
require __DIR__ . '/includes/header.php';
?>
<section class="landing-hero container" aria-labelledby="landing-title">
  <div class="landing-copy">
    <span class="landing-label"><span class="dot dot-green" aria-hidden="true"></span> Lengua de Señas Mexicana</span>
    <h1 id="landing-title">Aprende LSM.<br><span>Practica con tus manos.</span></h1>
    <p>Observa cada seña, practícala frente a tu cámara y recibe retroalimentación al instante. Desde tu navegador, a tu ritmo.</p>
    <a href="modulos.php" class="btn btn-primary landing-cta">Comenzar a practicar <span aria-hidden="true">→</span></a>
    <span class="landing-support">Sin instalaciones ni registro. Solo necesitas una cámara.</span>
  </div>
  <div class="landing-visual">
    <div class="landing-image-wrap">
      <img src="assets/images/thumbs/sign_a.webp" alt="Imagen de una seña del abecedario de Lengua de Señas Mexicana" loading="eager" fetchpriority="high">
    </div>
    <span class="landing-visual-caption"><span class="landing-caption-dot" aria-hidden="true"></span> Aprende observando y practicando</span>
  </div>
</section>
<?php require __DIR__ . '/includes/footer.php'; ?>
