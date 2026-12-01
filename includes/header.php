<?php $page = $page ?? ''; $pageTitle = $pageTitle ?? 'Aprende LSM'; ?>
<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#f8faf9">
  <meta name="description" content="Practica Lengua de Señas Mexicana con referencias visuales y reconocimiento de manos en tiempo real.">
  <title><?= e($pageTitle) ?> · Aprende LSM</title>
  <link rel="stylesheet" href="assets/css/styles.css?v=2">
  <link rel="icon" type="image/svg+xml" href="assets/images/favicon.svg">
</head>
<body class="page-<?= e($page) ?>">
<header class="site-header">
  <div class="container header-content">
    <a class="brand" href="index.php" aria-label="Aprende LSM, ir al inicio">
      <span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M7 16v-4c0-1.5 2.5-2.4 3.6-.8V5.7c0-2.1 3-2.1 3 0V4c0-2 3-2 3 0v1c.4-2 3-1.6 3 .5v2c.6-1.7 3-1 3 1v7c0 6-4 10-9.7 10h-1C8 25.5 6 21.5 4 18c-1.1-2.3 1.5-4 3-2Z"/></svg></span>
      <span>Aprende <strong>LSM</strong></span>
    </a>
    <nav class="site-nav" aria-label="Navegación principal">
      <?php if ($page === 'practica'): ?>
        <a href="modulos.php" class="header-practice-link">Todas las lecciones <span aria-hidden="true">↗</span></a>
      <?php else: ?>
        <a href="index.php" <?= $page === 'inicio' ? 'aria-current="page"' : '' ?>>Inicio</a>
        <a href="modulos.php" <?= $page === 'modulos' ? 'aria-current="page"' : '' ?>>Explorar lecciones</a>
      <?php endif; ?>
    </nav>
  </div>
</header>
<main>
