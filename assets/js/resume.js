(function () {
    var printButton = document.getElementById('print-btn');

    printButton.addEventListener('click', function () { window.print(); });

    // The button needs JavaScript, so it is hidden in the HTML until now
    printButton.hidden = false;

    /* ---------- Configurable resume ----------
       The resume in resume.html is the default. When database/resumes/index.json
       on the `database` branch names a version, that version's JSON file is
       fetched and the page is rebuilt from it. Anything else (no file, empty
       file, no version, a failed or invalid fetch) leaves the default in place.
       The markup built here must match resume.html class for class. */
    var BASE = 'https://cdn.jsdelivr.net/gh/rishi-singh26/ShikhaSingh-Portfolio@database/database/resumes/';
    var TIMEOUT_MS = 5000;
    var MIN_LOADING_MS = 1500; // shorter than this reads as a flicker
    var VERSION_PATTERN = /^[a-z0-9-]+$/;
    var DOT = '·';

    var paper = document.getElementById('main');

    function fetchText(url) {
        var controller = new AbortController();
        var timer = setTimeout(function () { controller.abort(); }, TIMEOUT_MS);

        return fetch(url, { signal: controller.signal, credentials: 'omit' })
            .then(function (response) {
                if (!response.ok) { throw new Error('HTTP ' + response.status); }
                return response.text();
            })
            .finally(function () { clearTimeout(timer); });
    }

    // Returns the selected version name, or null when the default should stay
    function readSelectedVersion(text) {
        if (!text.trim()) { return null; }
        var index = JSON.parse(text);
        var version = index && index.version;
        return typeof version === 'string' && VERSION_PATTERN.test(version) ? version : null;
    }

    /* ---------- DOM helpers (text only, never innerHTML) ---------- */
    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) { node.className = className; }
        if (text !== undefined) { node.textContent = text; }
        return node;
    }

    function append(parent) {
        for (var i = 1; i < arguments.length; i++) {
            if (arguments[i]) { parent.appendChild(arguments[i]); }
        }
        return parent;
    }

    function parseUrl(value) {
        try {
            var url = new URL(value);
            return url.protocol === 'https:' || url.protocol === 'mailto:' ? url : null;
        } catch (e) {
            return null;
        }
    }

    // Link for a safe URL, otherwise plain text so a bad URL can't run anything
    function link(className, text, value, label) {
        var url = parseUrl(value);
        if (!url) { return el('span', null, text); }

        var a = el('a', className, text);
        a.setAttribute('href', value);

        if (url.protocol === 'https:' && url.hostname !== window.location.hostname) {
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            if (label) { a.setAttribute('aria-label', label + ' (opens in a new tab)'); }
        }
        return a;
    }

    function block(id, title) {
        var section = el('section', 'block');
        section.setAttribute('aria-labelledby', id);
        var heading = el('h2', 'block-title', title);
        heading.id = id;
        return append(section, heading);
    }

    function entryTitle(title, suffix, className) {
        var h3 = el('h3', className || 'entry-title', title + (suffix ? ' ' : ''));
        if (suffix) { h3.appendChild(el('span', null, DOT + ' ' + suffix)); }
        return h3;
    }

    function entryHead(titleNode, right, rightClass) {
        return append(el('div', 'entry-head'), titleNode, right ? el('p', rightClass || 'entry-date', right) : null);
    }

    function meta(text) {
        return text ? el('p', 'entry-meta', text) : null;
    }

    function bullets(items, label) {
        var list = el('ul', 'bullets');
        items.forEach(function (text) { list.appendChild(el('li', null, text)); });
        return label ? [el('p', 'entry-label', label), list] : [list];
    }

    // "Supporting documents: Document 1 ↗ Document 2 ↗", or a single "View document ↗"
    function docLinks(urls) {
        if (!urls || !urls.length) { return null; }

        var one = urls.length === 1;
        var p = append(el('p', 'doc-links'),
            el('span', 'doc-links__label', one ? 'Supporting document:' : 'Supporting documents:'));

        urls.forEach(function (url, i) {
            var a = link('doc-link', one ? 'View document' : 'Document ' + (i + 1), url,
                one ? 'Supporting document' : 'Supporting document ' + (i + 1));
            if (a.tagName === 'A') { a.appendChild(arrow()); }
            p.appendChild(a);
        });
        return p;
    }

    function arrow() {
        var span = el('span', null, '↗');
        span.setAttribute('aria-hidden', 'true');
        return span;
    }

    function entry() {
        var li = el('li', 'entry');
        for (var i = 0; i < arguments.length; i++) {
            var part = arguments[i];
            if (Array.isArray(part)) { part.forEach(function (node) { append(li, node); }); } else { append(li, part); }
        }
        return li;
    }

    function list(className, items) {
        var ul = el('ul', className);
        items.forEach(function (item) { ul.appendChild(item); });
        return ul;
    }

    /* ---------- Sections ---------- */
    function buildHead(basics) {
        var name = el('h1', 'resume-name serif', basics.name);

        var contacts = el('ul', 'resume-contact');
        basics.contacts.forEach(function (contact) {
            contacts.appendChild(append(el('li'),
                contact.url ? link('text-link', contact.text, contact.url) : document.createTextNode(contact.text)));
        });

        var mark = el('img', 'resume-mark');
        mark.setAttribute('src', 'assets/images/caduceus.svg');
        mark.setAttribute('alt', '');
        mark.setAttribute('width', '60');
        mark.setAttribute('height', '96');

        return append(el('header', 'resume-head'),
            append(el('div', 'resume-head__text'),
                name,
                el('p', 'resume-role', basics.role + ' ' + DOT + ' ' + basics.location),
                contacts),
            mark);
    }

    function buildObjective(text) {
        return append(block('h-objective', 'Career objective'), el('p', null, text));
    }

    function buildEducation(items) {
        return append(block('h-education', 'Education'), list('entries', items.map(function (school) {
            return entry(entryHead(entryTitle(school.title, school.institution), school.period), meta(school.meta));
        })));
    }

    function buildTraining(items) {
        return append(block('h-training', 'Clinical training & experience'), list('entries', items.map(function (item) {
            // Notes and the covered list belong to the department line above, so they are indented under it
            var detail = el('div', 'entry-detail');
            if (item.note) { detail.appendChild(el('p', 'entry-note', item.note)); }
            if (item.covered && item.covered.length) {
                bullets(item.covered, item.coveredLabel || 'Covered:').forEach(function (node) { detail.appendChild(node); });
            }
            return entry(
                entryHead(entryTitle(item.title, item.organisation), item.period),
                meta(item.meta),
                detail.childNodes.length ? detail : null,
                docLinks(item.docs));
        })));
    }

    function buildResearch(items) {
        return append(block('h-research', 'Research & publications'), list('entries', items.map(function (item) {
            return entry(
                entryHead(entryTitle(item.type, item.venue), item.status, 'status'),
                el('p', 'pub-title', '“' + item.title + '”'),
                meta(item.meta),
                docLinks(item.docs));
        })));
    }

    function buildConferences(items, activities) {
        var section = append(block('h-conferences', 'Conferences & presentations'),
            list('entries compact', items.map(function (talk) {
                return entry(entryTitle(talk.title, null, 'entry-title entry-title--sm'), meta(talk.meta));
            })));

        if (activities) {
            var ul = el('ul', 'bullets');
            activities.items.forEach(function (text) { ul.appendChild(el('li', null, text)); });
            append(section, el('h3', 'subhead', activities.title), ul, docLinks(activities.docs));
        }
        return section;
    }

    function buildAwards(items) {
        return append(block('h-awards', 'Awards & achievements'), list('entries', items.map(function (award) {
            return entry(
                entryHead(entryTitle(award.title, award.organisation), award.label),
                el('p', 'entry-note', award.description),
                docLinks(award.docs));
        })));
    }

    function buildMemberships(memberships) {
        return append(block('h-memberships', 'Memberships'),
            el('p', null, memberships.items.join(' ' + DOT + ' ')),
            docLinks(memberships.docs));
    }

    function buildLanguages(languages) {
        var skills = el('dl', 'skills');
        skills.appendChild(append(el('div', 'skill'), el('dt', null, 'Languages'), el('dd', null, languages.join(', '))));
        return append(block('h-languages', 'Skills & languages'), skills);
    }

    function isArray(value) { return Array.isArray(value); }

    function validate(data) {
        var arrays = ['education', 'training', 'research', 'conferences', 'awards', 'languages'];
        if (!data || typeof data !== 'object' || !data.basics || typeof data.basics.name !== 'string' ||
            !isArray(data.basics.contacts) || typeof data.objective !== 'string' ||
            !data.memberships || !isArray(data.memberships.items)) {
            throw new Error('Invalid resume data');
        }
        arrays.forEach(function (key) {
            if (!isArray(data[key])) { throw new Error('Invalid resume data: ' + key); }
        });
        if (data.activities && !isArray(data.activities.items)) { throw new Error('Invalid resume data: activities'); }
    }

    // Builds both pages before touching the DOM, so a bad file can't leave a half-rendered resume
    function buildPages(data) {
        validate(data);

        var page1 = append(el('div', 'page'),
            buildHead(data.basics), buildObjective(data.objective),
            buildEducation(data.education), buildTraining(data.training), buildResearch(data.research));
        var page2 = append(el('div', 'page'),
            buildConferences(data.conferences, data.activities),
            buildAwards(data.awards), buildMemberships(data.memberships), buildLanguages(data.languages));

        var fragment = document.createDocumentFragment();
        return append(fragment, page1, page2);
    }

    function showLoading() {
        var status = el('p', 'resume-loading', 'Checking for resume version…');
        status.setAttribute('role', 'status');
        paper.setAttribute('aria-busy', 'true');
        printButton.parentNode.insertBefore(status, printButton);
        return status;
    }

    function init() {
        var status = showLoading();
        var shownAt = Date.now();

        function finish() {
            paper.removeAttribute('aria-busy');
            if (status.parentNode) { status.parentNode.removeChild(status); }
        }

        fetchText(BASE + 'index.json')
            .then(function (text) {
                var version = readSelectedVersion(text);
                if (!version) { return null; }
                return fetchText(BASE + version + '.json').then(function (json) {
                    return buildPages(JSON.parse(json));
                });
            })
            .catch(function () { return null; /* keep the default resume */ })
            .then(function (pages) {
                // Keep the indicator up for the minimum time, and swap the content
                // at the same moment it goes away so nothing changes under it earlier
                var wait = Math.max(0, MIN_LOADING_MS - (Date.now() - shownAt));
                setTimeout(function () {
                    if (pages) { paper.replaceChildren(pages); }
                    finish();
                }, wait);
            });
    }

    if (paper && window.fetch && window.AbortController && paper.replaceChildren) { init(); }
})();
