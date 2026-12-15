/**
 * Motion control.
 *
 * The flight can be stopped from two places — the button and the space bar —
 * so both go through lofi.js's toggleMovement(), and this file only reacts to
 * the 'terrain-motion' event it fires. That way the icon can never disagree
 * with what the terrain is actually doing.
 */

function motionButton()
{
    return document.getElementById("motion-toggle");
}

function syncMotionButton(moving)
{
    const btn = motionButton();
    if (!btn) return;

    btn.classList.toggle("paused", !moving);
    btn.setAttribute("aria-label", moving ? "Pause the flight" : "Resume the flight");
    btn.setAttribute("title", (moving ? "Pause the flight" : "Resume the flight") + " (space)");

    document.getElementById("background").classList.toggle("moving", moving);
}

function toggleMotion()
{
    syncMotionButton(toggleMovement());
}

window.addEventListener("terrain-motion", function (e)
{
    syncMotionButton(e.detail.moving);
});

function resetToStartScreen()
{
    if (document.getElementById("title-name").classList.contains("small"))
    {
        stopMovement();
        document.getElementById("background").classList.add("moving");

        document.getElementById("title-name").classList.remove("small");
        document.getElementById("start-container").classList.remove("hide");
        motionButton().classList.add("hide");
        syncMotionButton(true);

        //Hide nav bar and any open panel
        document.getElementById("navbar").classList.add("off-screen");
        hideAllPanels();

        //Check if its animating the opening
        if (terrainStartAnimator)
        {
            clearInterval(terrainStartAnimator);
            terrainStartAnimator = undefined;
        }
        clearFrame();
    }
}
