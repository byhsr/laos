// The widget contract taught to agents. The frontend renders a fenced ```widget
// block in a reply as a sandboxed iframe; this is the one format it understands,
// so the wording here and the parser in src/widgets.ts must agree.

pub(crate) const WIDGET_NOTE: &str = "\nYou may answer with a widget when a visual explains better than text: a fenced code block tagged `widget` containing one self-contained HTML snippet — inline CSS and JS only, no external requests, and use the CSS variables --bg (background), --ink (text), --ac (accent) and --border. Inside it, call sendPrompt(text) to continue the conversation from a button and pin() to pin the widget to the canvas. Do not wrap a widget in prose beyond a short lead-in.";
