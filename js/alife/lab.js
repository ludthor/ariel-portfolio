// Both experiments keep their model when the canvas changes size or leaves view.
export function experiment(create) {
  let frame, scene, canvas, ctx, events, previous, running, observer;
  function paint() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    scene.draw(ctx, canvas.width, canvas.height);
  }
  function resize() {
    const scale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, canvas.clientWidth * scale);
    canvas.height = Math.max(1, canvas.clientHeight * scale);
    paint();
  }
  function animate(now) {
    const dt = previous == null ? 0 : Math.min(0.08, (now - previous) / 1000);
    previous = now;
    scene.step(dt);
    paint();
    frame = requestAnimationFrame(animate);
  }
  function pause() {
    running = false;
    cancelAnimationFrame(frame);
    canvas.style.pointerEvents = 'none';
  }
  function resume() {
    if (running) return;
    running = true;
    previous = null;
    canvas.style.pointerEvents = 'auto';
    frame = requestAnimationFrame(animate);
  }
  function init(c, context, controls) {
    canvas = c;
    ctx = context;
    events = new AbortController();
    const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: events.signal });
    scene = create({ canvas, controls, listen, paint });
    // The controls may reflow after a translation, a font load or a status change.
    observer = new ResizeObserver(resize);
    observer.observe(canvas);
    listen(window, 'resize', resize);
    resize();
    resume();
  }
  function destroy() {
    pause();
    events.abort();
    observer.disconnect();
    scene = canvas = ctx = null;
  }
  return { init, pause, resume, destroy };
}

export function dot(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}
