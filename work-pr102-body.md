In Firefox and WebKit a part dragged from the list onto a socket was not placed. When the drag started the page redrew the whole page to mark the sockets that take the part, and that redraw replaced the element being dragged. Both browsers give up a drag whose element is replaced, so no drop reached the socket. Chromium keeps such a drag, which is why the test passed there.

The page now leaves the list of parts alone when a drag starts: it marks the dragged part as selected on its own element and redraws only the bracket.

Redrawing the page a moment after the drag had started was tried first. That was enough for WebKit and not for Firefox, so the dragged element is not redrawn at all.

The test of the drag ran in Chromium only and now runs in Firefox and WebKit as well. Before the fix it failed in both.
