**Aprende LSM · Aplicación web**  
Aplicación para practicar señas de la Lengua de Señas Mexicana utilizando la cámara.  
**Requisitos**  
1. **PHP 8.0 o superior.**  
2. Navegador moderno con cámara.  
3. **HTTPS**  
**Licencia**  
**GPL-3.0**  

**Contenido**
- Módulos: Abecedario, Saludos y despedidas, Familia y Colores (19 lecciones).
- Las lecciones de Colores utilizan validación por fases durante la práctica con cámara.
- Las referencias precalculadas disponibles están en `assets/references/`; las demás se generan desde el video al iniciar la práctica por primera vez y se almacenan en el navegador.
- Para verificar el catálogo y los motores, ejecuta `npm test` y `php tests/validate-content.php`.
