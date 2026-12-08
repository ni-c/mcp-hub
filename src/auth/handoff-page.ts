import { escapeHtml, renderPage } from './page.js';

/**
 * The page a login or consent answer lands on before the browser goes back to
 * the client.
 *
 * Browsers apply `form-action` to every hop of the redirect chain a form
 * submission starts, and that chain used to run all the way to the client and
 * past it: Gemini's redirect_uri answers with yet another redirect, to an origin
 * the hub cannot know (#157). Ending the form's navigation here, on the hub's
 * own origin, and starting the next one with a refresh and a link — neither is a
 * form submission — keeps `form-action 'self'` true without listing anybody.
 * A form would restart the chain, which is why the fallback is a link.
 */
export function renderHandoffPage(returnTo: string): string {
  const target = escapeHtml(returnTo);
  return renderPage(
    'Returning to the app',
    `<div class="card">
<h1>Returning to the app</h1>
<p>Your answer is on its way to the app that asked for access.</p>
<p><a href="${target}">Continue</a></p>
</div>`,
    `<meta http-equiv="refresh" content="0;url=${target}">
`
  );
}
