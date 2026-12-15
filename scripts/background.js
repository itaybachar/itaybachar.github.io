/**
 * Backdrop drift.
 *
 * The nebula used to chase the cursor. It read as the page wobbling rather
 * than as depth, so it's off. The slow vertical scroll (the `moving` class,
 * keyframes in background.css) is a separate thing and still runs — that's
 * the one that makes the starfield feel like it's going somewhere.
 *
 * Set CURSOR_PARALLAX back to true to get the old behaviour; MOVE_POWER is
 * what controls how far it travels.
 */

const CURSOR_PARALLAX = false;
const MOVE_POWER = 1.5;          // was 5

// Touch devices never had a cursor to follow, so they drift on their own.
// Kept, but small enough that you'd have to be looking for it.
const TOUCH_DRIFT_PERCENT = 0.5; // was 2
const TOUCH_DRIFT_MS = 6000;     // was 2000

let randomMotionTimer = undefined;

const background = document.getElementById("background");

const isMobile = window.matchMedia("(pointer:coarse)").matches;

if (!isMobile && CURSOR_PARALLAX)
{
    document.body.addEventListener('mousemove', (e) =>
    {
        const windowWidth = window.innerWidth;
        const windowHeight = window.innerHeight;
        const mouseX = MOVE_POWER * (e.pageX - windowWidth / 2) / windowWidth / 2;
        let mouseY = MOVE_POWER * (e.pageY - windowHeight / 2) / windowHeight / 2;

        if (background.classList.contains("moving"))
            mouseY = 0;
        background.style.transform = `translate3d(${mouseX}%, ${mouseY}%, 0)`;

        if (canvas)
        {
            canvas.style.transform = `translate3d(${0.3 * mouseX}%, ${0.5 * mouseY}%, 0)`;
        }
    });
}
else if (isMobile)
{
    background.style.transitionDuration = "4s";
    randomMotionTimer = setInterval(() =>
    {
        let x = Math.random() * TOUCH_DRIFT_PERCENT;
        let y = Math.random() * TOUCH_DRIFT_PERCENT;

        if (background.classList.contains("moving"))
            y = 0;

        background.style.transform = `translate3d(${x}%, ${y}%, 0)`;
    }, TOUCH_DRIFT_MS);
}
