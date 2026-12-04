// Where the feedback form sends its answers. GitHub Pages can't receive form posts, so they go to a
// form service that accepts a JSON POST from the browser (Formspree's endpoints look like
// https://formspree.io/f/xxxxxxxx). While FEEDBACK_ENDPOINT is empty the feedback page explains that
// feedback isn't open yet and no page links to it.
export const FEEDBACK_ENDPOINT = '';

// Named on the feedback page so people know who stores what they send.
export const FEEDBACK_SERVICE = { name: 'Formspree', privacyUrl: 'https://formspree.io/legal/privacy-policy/' };
