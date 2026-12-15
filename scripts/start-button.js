let terrainStartAnimator = undefined;

function startButton()
{
    document.getElementById("title-name").classList.add("small");
    document.getElementById("start-container").classList.add("hide");
    // The control appears once the terrain has finished booting up.
    document.getElementById("motion-toggle").classList.add("hide");

    initCanvas();

    height = 0;
    width = reachWidth;
    terrainStartAnimator = setInterval(expandTerrain, 50);

    // Load Nav
    document.getElementById("navbar").classList.remove("off-screen")
    document.getElementById("navbar").classList.remove("hide")
}

function expandTerrain()
{
    height++;
    flyingDelta = 0.01;


    if (height >= reachHeight)
    {
        height = reachHeight;
        clearInterval(terrainStartAnimator);
        terrainStartAnimator = undefined;
        document.getElementById("motion-toggle").classList.remove("hide");
        startMovement();
        syncMotionButton(true);
    }
    else
    {
        drawTerrain();
        flying += flyingDelta;
    }
}

//Temp function
function fastStart()
{
    document.getElementById("title-name").classList.add("small");
    document.getElementById("start-container").classList.add("hide");
    document.getElementById("motion-toggle").classList.remove("hide");
    initCanvas();

    height = reachHeight;
    drawTerrain();
    syncMotionButton(false);
}

document.addEventListener('DOMContentLoaded', function ()
{
    // fastStart();
}, false);