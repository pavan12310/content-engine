// landing-early.js - runs before the page is drawn: marks that JavaScript is on, so parts can start hidden and animate in
// (without JavaScript, everything simply shows).
document.documentElement.classList.replace("nojs", "js");
