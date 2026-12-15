/**
 * Panel switching.
 *
 * The menu is the cabinet select; each panel is a machine. Only one is ever
 * on screen, and the menu goes away while you're reading one so the two
 * never overlap on a short screen.
 */

const PANELS = ['about', 'projects', 'scores', 'contact'];

let openPanelName = undefined;

function panelEl(name)
{
    return document.getElementById('panel-' + name);
}

function flashOneUp()
{
    const oneup = document.getElementById('oneup');
    if (!oneup) return;

    // Restart the animation even if it's mid-flight from the last switch.
    oneup.classList.remove('flash');
    void oneup.offsetWidth;
    oneup.classList.add('flash');
}

function openPanel(name)
{
    if (PANELS.indexOf(name) === -1) return;

    // Switching straight from one panel to another: drop the old one first.
    if (openPanelName && openPanelName !== name)
    {
        const previous = panelEl(openPanelName);
        previous.classList.add('hide');
        previous.classList.remove('show', 'off-screen');
    }

    const panel = panelEl(name);
    if (!panel) return;

    document.getElementById('navbar').classList.add('off-screen');

    panel.classList.remove('hide', 'off-screen');
    panel.classList.add('show');
    openPanelName = name;
    document.body.classList.add('panel-open');

    flashOneUp();

    // Keyboard users land on the way out rather than at the top of the page.
    const back = panel.querySelector('.t-back');
    if (back) back.focus({ preventScroll: true });
}

function closePanel()
{
    if (!openPanelName) return;

    const panel = panelEl(openPanelName);
    const name = openPanelName;
    openPanelName = undefined;

    panel.classList.remove('show');
    panel.classList.add('off-screen');
    document.body.classList.remove('panel-open');

    window.setTimeout(function ()
    {
        // Only tidy up if nothing else has opened in the meantime.
        if (openPanelName !== name)
        {
            panel.classList.add('hide');
            panel.classList.remove('off-screen');
        }
    }, 260);

    const navbar = document.getElementById('navbar');
    navbar.classList.remove('off-screen');
    navbar.classList.remove('hide');
}

/** Used by resetToStartScreen: no animation, everything just goes. */
function hideAllPanels()
{
    openPanelName = undefined;
    document.body.classList.remove('panel-open');
    PANELS.forEach(function (name)
    {
        const panel = panelEl(name);
        if (!panel) return;
        panel.classList.add('hide');
        panel.classList.remove('show', 'off-screen');
    });
}

document.addEventListener('keydown', function (e)
{
    if (e.key === 'Escape' && openPanelName) closePanel();
});
