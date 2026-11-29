// Exercise the real title page and its scroll container with a long title and each artwork shape.
window.checkTitleLayout = function () {
    const banner = document.querySelector('.detail-banner');
    const back = document.querySelector('.detail .back-link');
    const poster = document.querySelector('.detail-art .art');
    const copy = document.querySelector('.detail-copy');
    const ambient = document.getElementById('ambient');
    const main = document.getElementById('main');
    if (!banner || !banner.contains(ambient)) return 'backdrop is outside the title banner';
    main.scrollTop = 0;
    const bounds = e => e.getBoundingClientRect();
    const width = innerWidth, inset = width * .05;
    const originalHeader = bounds(banner), originalArt = bounds(poster);
    // Metadata arrives after the banner mounts and must not shift the artwork or episode list.
    copy.querySelector('.synopsis').textContent = '测试简介。'.repeat(80);
    const credits = copy.querySelector('.credits');
    // renderPlayback replaces these rows when live metadata arrives. The page may
    // already contain director and cast rows by the time instrumentation runs.
    credits.replaceChildren();
    credits.hidden = false;
    for (const tag of ['dt','dd','dt','dd']) {
        const node = document.createElement(tag);
        node.textContent = tag === 'dt' ? '主演' : '演员姓名'.repeat(20);
        credits.append(node);
    }
    copy.querySelector('h1').textContent += '一个特别长的片名'.repeat(9);
    const art = bounds(poster), header = bounds(banner), bg = bounds(ambient);
    if (Math.abs(header.height-originalHeader.height) > 2 || Math.abs(art.top-originalArt.top) > 2)
        return {shiftedHeader: [originalHeader.height, header.height], shiftedPoster: [originalArt.top, art.top]};
    if (Math.abs(bg.width - width) > 2 || Math.abs(bg.height - header.height) > 2
        || Math.abs(art.width / art.height - 2/3) > .015 || bounds(copy).right >= art.left
        || art.right > width-inset+2 || bounds(back).left < inset-5
        || bounds(back).top < innerHeight*.05-4 || art.bottom > header.bottom
        || main.scrollWidth > main.clientWidth + 1) return {
        viewport: [width, innerHeight], banner: header.toJSON(), backdrop: bg.toJSON(),
        poster: art.toJSON(), copyRight: bounds(copy).right, back: bounds(back).toJSON(), scrollWidth: main.scrollWidth
    };
    const frame = document.createElement('img');
    const stage = document.getElementById('backdrop');
    stage.append(frame);
    frame.className = 'poster-fallback';
    if (getComputedStyle(frame).display !== 'none') return 'portrait backdrop is visible';
    frame.className = 'still';
    if (getComputedStyle(frame).objectFit !== 'cover' || Math.abs(bounds(frame).width - header.width) > 2) return 'landscape backdrop does not cover banner';
    frame.remove();
    const page = document.querySelector('.detail');
    const extra = document.createElement('div');
    extra.style.height = '100vh';
    page.append(extra);
    main.scrollTop = 120;
    const follows = main.scrollTop > 0 && Math.abs(bounds(ambient).top - bg.top + main.scrollTop) < 2;
    main.scrollTop = 0;
    extra.remove();
    return follows || 'backdrop did not scroll with its title';
};
