(function () {
    var printButton = document.getElementById('print-btn');
    if (!printButton) { return; }

    printButton.addEventListener('click', function () { window.print(); });

    // The button needs JavaScript, so it is hidden in the HTML until now
    printButton.hidden = false;
})();
