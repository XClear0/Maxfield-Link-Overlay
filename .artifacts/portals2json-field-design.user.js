// ==UserScript==
// @id             iitc-plugin-portals2json-field-design
// @name           IITC plugin: Portals to Field Design
// @namespace      https://github.com/Konano/Ingress-Field-Design
// @version        2.0.0
// @description    Export visible or drawn Portals as Bookmarks JSON for Ingress Field Design and MultField.
// @category       Portal
// @match          https://intel.ingress.com/*
// @grant          none
// @run-at         document-end
// ==/UserScript==

// Modernized from Ingress-Field-Design's portals2json (Portals-in-Polygons,
// MIT License, Copyright (c) 2017 Brian Hayes). IITC integration was
// informed by yuehuTi/iitc-ce-portal-filter.
// SPDX-License-Identifier: MIT

(function () {
  'use strict';

  function wrapper(info) {
    if (typeof window.plugin !== 'function') window.plugin = function () {};
    if (window.plugin.portals2jsonFieldDesign) return;
    const plugin = (window.plugin.portals2jsonFieldDesign = {});
    const id = 'portals2json-field-design';
    const maxMultField = 1000;
    const snapMetres = 5;
    const halfWorld = Math.PI * 6378137;
    const worldWidth = 2 * halfWorld;
    let L;

    const en = {
      title: 'Field Design Export',
      format: 'Format',
      standard: 'Standard (Others)',
      mult: 'MultField (A / B / Others)',
      scope: 'Candidate Portals',
      viewport: 'Current map view',
      drawings: 'Draw Tools shapes and markers',
      bookmarks: 'Bookmarks folder: Others',
      viewHelp: 'Map and Draw Tools use loaded, visible Portals. Zoom in and let IITC finish loading before exporting.',
      bookmarkHelp: 'Reads the active Bookmarks project. Map filters do not apply to this folder.',
      anchorHelp: 'Select a Portal on the map and add it to A or B. Each group needs an anchor. The first in each group is used for the preview lines.',
      useBookmarks: 'Load A / B from Bookmarks',
      noAnchorFolders: 'Create unambiguous A and B folders in the active Bookmarks project, each with at least one Portal.',
      missingBookmarks: 'Enable the IITC Bookmarks plugin first.',
      missingOthers: 'No Others folder in the active Bookmarks project.',
      addSelected: 'Add selected Portal',
      chooseFirst: 'Use first',
      remove: 'Remove',
      first: 'First',
      selected: 'Selected',
      noSelection: 'Select a loaded Portal on the map first.',
      alreadyAdded: 'This Portal is already in the group.',
      overlap: 'The same Portal cannot be in both A and B.',
      missingDraw: 'Enable the IITC Draw Tools plugin first.',
      emptyDraw: 'Draw a polygon, rectangle, circle, line or marker first.',
      missingAnchors: 'Put at least one anchor in each of A and B.',
      coincident: 'The first anchors of A and B must have different coordinates.',
      noCandidates: 'No eligible Portals found. Check the selected area, map filters, or Bookmarks folder.',
      tooMany: 'MultField accepts up to 1,000 Portals including anchors. Narrow the selection.',
      success: 'Portals exported',
      refreshed: 'Anchor groups updated. Generate the export again.',
      generate: 'Generate JSON',
      copy: 'Copy JSON',
      download: 'Download portal.txt',
      copied: 'JSON copied.',
      manualCopy: 'JSON selected. Use your device’s copy command.',
      reselect: 'On mobile, you can close the dialog, select a Portal, and reopen it.',
    };

    const zh = {
      title: 'Field Design 导出',
      format: '导出格式',
      standard: '普通（Others）',
      mult: '多重规划（A / B / Others）',
      scope: '候选点来源',
      viewport: '当前地图视野',
      drawings: 'Draw Tools 图形和 Marker',
      bookmarks: 'Bookmarks 的 Others 文件夹',
      viewHelp: '地图和 Draw Tools 使用已加载且显示的 Portal。导出前请放大地图并等待数据加载。',
      bookmarkHelp: '读取当前 Bookmarks 项目中的文件夹，地图筛选不影响此来源。',
      anchorHelp: '在地图上选中 Portal，再加入 A 或 B。每组至少一个锚点，组内首个锚点用于生成预览连线。',
      useBookmarks: '从 Bookmarks 载入 A / B',
      noAnchorFolders: '请在当前 Bookmarks 项目中准备可唯一识别的 A 和 B 文件夹，每组至少收藏一个 Portal。',
      missingBookmarks: '请先启用 IITC 的 Bookmarks 插件。',
      missingOthers: '当前 Bookmarks 项目里没有 Others 文件夹。',
      addSelected: '添加所选 Portal',
      chooseFirst: '设为首选',
      remove: '移除',
      first: '首选',
      selected: '已选中',
      noSelection: '请先在地图上选中一个已加载的 Portal。',
      alreadyAdded: '该 Portal 已在这一组。',
      overlap: '同一个 Portal 不能同时加入 A 和 B。',
      missingDraw: '请先启用 IITC 的 Draw Tools 插件。',
      emptyDraw: '请先绘制多边形、矩形、圆、线或 Marker。',
      missingAnchors: '请为 A、B 两组各添加至少一个锚点。',
      coincident: 'A、B 两组的首选锚点须位于不同坐标。',
      noCandidates: '没有符合条件的 Portal。请检查圈选范围、地图过滤条件或 Bookmarks 文件夹。',
      tooMany: 'MultField 最多接收 1,000 个 Portal，含锚点。请缩小候选范围。',
      success: '已导出的 Portal',
      refreshed: '锚点分组已更新，请重新生成。',
      generate: '生成 JSON',
      copy: '复制 JSON',
      download: '下载 portal.txt',
      copied: '已复制 JSON。',
      manualCopy: '已选中 JSON，可使用设备的复制命令。',
      reselect: '在移动端，可关闭面板后选点，再重新打开面板。',
    };

    const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
    const t = languages.some((language) => /^zh\b/i.test(language || '')) ? zh : en;
    const groups = { A: [], B: [] };
    let format = 'standard';
    let scope = 'viewport';
    let refreshSelection;

    function error(key) {
      return new Error(t[key]);
    }

    function coordinate(lat, lng) {
      if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lng)) return null;
      if (lng < -180 || lng >= 180) lng = ((lng + 180) % 360 + 360) % 360 - 180;
      return lat.toFixed(6) + ',' + lng.toFixed(6);
    }

    function mapPortal(guid, portal) {
      const pos = portal?.getLatLng?.();
      if (!guid || !pos) return null;
      const latlng = coordinate(pos.lat, pos.lng);
      if (!latlng) return null;
      return { guid, latlng, label: portal.options?.data?.title || latlng };
    }

    function bookmarkPortal(bookmark) {
      if (!bookmark || typeof bookmark.guid !== 'string' || !bookmark.guid ||
          typeof bookmark.latlng !== 'string') return null;
      const coords = bookmark.latlng.split(',').map((value) => value.trim());
      if (coords.length !== 2 || coords.some((value) => !value)) return null;
      const latlng = coordinate(Number(coords[0]), Number(coords[1]));
      if (!latlng) return null;
      return { guid: bookmark.guid, latlng, label: bookmark.label || latlng };
    }

    function unique(portals) {
      const byGuid = new Map();
      for (const portal of portals) {
        if (portal && !byGuid.has(portal.guid)) byGuid.set(portal.guid, portal);
      }
      return [...byGuid.values()];
    }

    function getFolders() {
      const bookmarks = window.plugin.bookmarks;
      const folders = bookmarks?.currentProject?.portals ?? bookmarks?.bkmrksObj?.portals;
      if (!folders) throw error('missingBookmarks');
      return folders;
    }

    function findFolder(folders, label) {
      const exact = folders['id' + label];
      if (exact) return exact;
      const matches = Object.values(folders).filter((folder) => (
        typeof folder?.label === 'string' && folder.label.trim().toLowerCase() === label.toLowerCase()
      ));
      return matches.length === 1 ? matches[0] : null;
    }

    function folderPortals(folder) {
      return unique(Object.values(folder?.bkmrk ?? {}).map(bookmarkPortal));
    }

    function loadAnchors() {
      const folders = getFolders();
      const a = folderPortals(findFolder(folders, 'A'));
      const b = folderPortals(findFolder(folders, 'B'));
      if (!a.length || !b.length) throw error('noAnchorFolders');
      const aGuids = new Set(a.map((portal) => portal.guid));
      if (b.some((portal) => aGuids.has(portal.guid))) throw error('overlap');
      groups.A = a;
      groups.B = b;
    }

    function wrapNear(value, reference, period) {
      return value - period * Math.round((value - reference) / period);
    }

    function project(point) {
      return L.CRS.EPSG3857.project(L.latLng(point));
    }

    function projectPath(latlngs) {
      return latlngs.reduce((points, latlng) => {
        const point = project(latlng);
        if (points.length) point.x = wrapNear(point.x, points[points.length - 1].x, worldWidth);
        points.push(point);
        return points;
      }, []);
    }

    function segmentDistanceSq(x, y, a, b) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const lengthSq = dx * dx + dy * dy;
      const fraction = lengthSq ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / lengthSq)) : 0;
      return (x - a.x - fraction * dx) ** 2 + (y - a.y - fraction * dy) ** 2;
    }

    function ringPosition(point, ring) {
      if (ring.length < 3) return 'outside';
      const x = wrapNear(point.x, ring[0].x, worldWidth);
      let inside = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[j];
        const b = ring[i];
        if (segmentDistanceSq(x, point.y, a, b) < 1e-8) return 'boundary';
        if ((a.y > point.y) !== (b.y > point.y) &&
            x < a.x + ((point.y - a.y) * (b.x - a.x)) / (b.y - a.y)) inside = !inside;
      }
      return inside ? 'inside' : 'outside';
    }

    function flatPaths(latlngs) {
      if (!latlngs?.length) return [];
      return Array.isArray(latlngs[0]) ? latlngs.flatMap(flatPaths) : [latlngs];
    }

    function polygons(latlngs) {
      if (!latlngs?.length) return [];
      if (!Array.isArray(latlngs[0])) return [[projectPath(latlngs)]];
      const rings = latlngs.filter((ring) => ring.length);
      if (!rings.length) return [];
      if (!Array.isArray(rings[0][0])) return [rings.map(projectPath)];
      return rings.flatMap(polygons);
    }

    function insidePolygon(point, [outer, ...holes]) {
      return ringPosition(point, outer) !== 'outside' &&
        holes.every((hole) => ringPosition(point, hole) !== 'inside');
    }

    function nearPath({ point, position }, path) {
      if (path.length < 2) return false;
      const x = wrapNear(point.x, path[0].x, worldWidth);
      const scale = Math.max(0.087, Math.cos(position.lat * Math.PI / 180));
      const limitSq = (snapMetres / scale) ** 2;
      return path.slice(1).some((end, i) => segmentDistanceSq(x, point.y, path[i], end) <= limitSq);
    }

    function collectDrawShapes() {
      const items = window.plugin.drawTools?.drawnItems;
      if (!items?.eachLayer) throw error('missingDraw');
      const areas = [];
      const markers = [];
      items.eachLayer((layer) => {
        if (typeof layer.getRadius === 'function' && typeof layer.getLatLng === 'function') {
          const center = layer.getLatLng();
          const radius = layer.getRadius();
          areas.push(({ position }) => center.distanceTo(position) <= radius);
        } else if (layer instanceof L.Polyline) {
          // IITC's Geodesic classes override getLatLngs() to give control
          // points. Leaflet's base getter reads the actual rendered path.
          const rendered = L.Polyline.prototype.getLatLngs.call(layer);
          if (layer instanceof L.Polygon) {
            const shapes = polygons(rendered);
            areas.push(({ point }) => shapes.some((shape) => insidePolygon(point, shape)));
          } else {
            const paths = flatPaths(rendered).map(projectPath);
            areas.push((portal) => paths.some((path) => nearPath(portal, path)));
          }
        } else if (typeof layer.getLatLng === 'function') {
          markers.push(layer.getLatLng());
        }
      });
      if (!areas.length && !markers.length) throw error('emptyDraw');
      return { areas, markers };
    }

    function selectDrawn(visible) {
      const { areas, markers } = collectDrawShapes();
      const positions = visible.map(({ portal, position }) => ({ portal, position, point: project(position) }));
      const selected = positions.filter((entry) => areas.some((matches) => matches(entry))).map((entry) => entry.portal);
      for (const marker of markers) {
        let nearest;
        let best = snapMetres;
        for (const entry of positions) {
          const distance = marker.distanceTo(entry.position);
          if (distance > best) continue;
          if (distance === best && nearest && entry.portal.guid > nearest.guid) continue;
          nearest = entry.portal;
          best = distance;
        }
        if (nearest) selected.push(nearest);
      }
      return selected;
    }

    function visiblePortals() {
      const visible = [];
      for (const [guid, marker] of Object.entries(window.portals ?? {})) {
        if (!marker || !window.map.hasLayer(marker) || window.IITC?.filters?.filterPortal?.(marker)) continue;
        const portal = mapPortal(guid, marker);
        if (portal) visible.push({ portal, position: marker.getLatLng() });
      }
      return visible;
    }

    function candidatePortals() {
      if (scope === 'bookmarks') {
        const folder = findFolder(getFolders(), 'Others');
        if (!folder) throw error('missingOthers');
        return folderPortals(folder);
      }
      const visible = visiblePortals();
      if (scope === 'draw') return selectDrawn(visible);
      const bounds = window.map.getBounds();
      const west = bounds.getWest();
      const east = bounds.getEast();
      const center = (west + east) / 2;
      return visible.filter(({ position }) => bounds.contains([position.lat, wrapNear(position.lng, center, 360)]))
        .map(({ portal }) => portal);
    }

    function bookmarkFolder(label, portals) {
      // JsonCpp enumerates member names in lexical order. Fixed-width keys
      // keep the first A and B anchors first when MultField reads the file.
      const bkmrk = Object.fromEntries(portals.map((portal, index) => [
        'id' + String(index).padStart(6, '0'), portal,
      ]));
      return { label, state: 1, bkmrk };
    }

    function makePayload() {
      const mult = format === 'mult';
      const a = mult ? groups.A : [];
      const b = mult ? groups.B : [];
      if (mult && (!a.length || !b.length)) throw error('missingAnchors');
      if (mult && a[0].latlng === b[0].latlng) throw error('coincident');
      const anchors = new Set([...a, ...b].map((portal) => portal.guid));
      const others = unique(candidatePortals()).filter((portal) => !anchors.has(portal.guid));
      if (!others.length) throw error('noCandidates');
      const count = a.length + b.length + others.length;
      if (mult && count > maxMultField) throw error('tooMany');
      const portals = { idOthers: bookmarkFolder('Others', others) };
      if (mult) {
        portals.idA = bookmarkFolder('A', a);
        portals.idB = bookmarkFolder('B', b);
      }
      const payload = { maps: { idOthers: bookmarkFolder('Others', []) }, portals };
      return {
        text: JSON.stringify(payload),
        summary: mult ? 'A ' + a.length + ' · B ' + b.length + ' · Others ' + others.length + ' / ' + count : String(count),
      };
    }

    function button(label, action) {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = label;
      el.addEventListener('click', action);
      return el;
    }

    function select(label, options, value) {
      const row = document.createElement('label');
      row.className = 'ifd-row';
      const field = document.createElement('select');
      options.forEach(([key, title]) => {
        const option = document.createElement('option');
        option.value = key;
        option.textContent = title;
        field.append(option);
      });
      field.value = value;
      row.append(label, field);
      return { row, field };
    }

    function showDialog() {
      const root = document.createElement('div');
      root.className = 'ifd-export';
      const formatPicker = select(t.format, [['standard', t.standard], ['mult', t.mult]], format);
      const scopePicker = select(t.scope, [['viewport', t.viewport], ['draw', t.drawings], ['bookmarks', t.bookmarks]], scope);
      const scopeHelp = document.createElement('p');
      const anchorArea = document.createElement('section');
      const help = document.createElement('p');
      help.textContent = t.anchorHelp + ' ' + t.reselect;
      const current = document.createElement('p');
      const lists = document.createElement('div');
      lists.className = 'ifd-groups';
      const output = document.createElement('textarea');
      output.readOnly = true;
      output.rows = 4;
      output.setAttribute('aria-label', 'JSON');
      const status = document.createElement('p');
      status.setAttribute('role', 'status');

      function setStatus(message, failed = false) {
        status.textContent = message;
        status.classList.toggle('ifd-error', failed);
      }

      function resetOutput(message = '') {
        output.value = '';
        output.hidden = true;
        copy.disabled = true;
        download.disabled = true;
        setStatus(message);
      }

      const copy = button(t.copy, async () => {
        try {
          await navigator.clipboard.writeText(output.value);
          setStatus(t.copied);
        } catch {
          output.focus();
          output.select();
          output.setSelectionRange(0, output.value.length);
          setStatus(t.manualCopy);
        }
      });

      const download = button(t.download, () => {
        const url = URL.createObjectURL(new Blob([output.value + '\n'], { type: 'text/plain;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'portal.txt';
        root.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      });

      const generate = button(t.generate, () => {
        resetOutput();
        try {
          const result = makePayload();
          output.value = result.text;
          output.hidden = false;
          copy.disabled = false;
          download.disabled = false;
          setStatus(t.success + ' · ' + result.summary);
        } catch (err) {
          setStatus(err.message, true);
        }
      });

      function groupAction(action) {
        try {
          action();
          renderAnchors();
          resetOutput(t.refreshed);
        } catch (err) {
          setStatus(err.message, true);
        }
      }

      function selectedPortal() {
        const guid = window.selectedPortal;
        return guid ? mapPortal(guid, window.portals?.[guid]) : null;
      }

      function renderAnchors() {
        const chosen = selectedPortal();
        current.textContent = chosen ? t.selected + ' · ' + chosen.label : t.noSelection;
        lists.replaceChildren();
        for (const group of ['A', 'B']) {
          const fieldset = document.createElement('fieldset');
          const legend = document.createElement('legend');
          legend.textContent = group + ' (' + groups[group].length + ')';
          const add = button(t.addSelected, () => groupAction(() => {
            const portal = selectedPortal();
            if (!portal) throw error('noSelection');
            const other = group === 'A' ? 'B' : 'A';
            if (groups[other].some(({ guid }) => guid === portal.guid)) throw error('overlap');
            if (groups[group].some(({ guid }) => guid === portal.guid)) throw error('alreadyAdded');
            groups[group].push(portal);
          }));
          add.disabled = !chosen;
          const list = document.createElement('ol');
          groups[group].forEach((portal, index) => {
            const item = document.createElement('li');
            const name = document.createElement('div');
            name.title = portal.latlng;
            name.textContent = portal.label + (index === 0 ? ' · ' + t.first : '');
            item.append(name);
            if (index > 0) {
              item.append(button(t.chooseFirst, () => groupAction(() => {
                groups[group].unshift(groups[group].splice(index, 1)[0]);
              })));
            }
            item.append(button(t.remove, () => groupAction(() => groups[group].splice(index, 1))));
            list.append(item);
          });
          fieldset.append(legend, add, list);
          lists.append(fieldset);
        }
      }

      function syncOptions() {
        format = formatPicker.field.value;
        scope = scopePicker.field.value;
        anchorArea.hidden = format !== 'mult';
        scopeHelp.textContent = scope === 'bookmarks' ? t.bookmarkHelp : t.viewHelp;
        resetOutput();
      }

      formatPicker.field.addEventListener('change', syncOptions);
      scopePicker.field.addEventListener('change', syncOptions);
      anchorArea.append(help, current, lists, button(t.useBookmarks, () => groupAction(loadAnchors)));
      const actions = document.createElement('div');
      actions.className = 'ifd-row';
      actions.append(generate, copy, download);
      root.append(formatPicker.row, scopePicker.row, scopeHelp, anchorArea, actions, status, output);
      renderAnchors();
      syncOptions();
      window.dialog({
        id,
        title: t.title,
        html: root,
        width: Math.min(625, window.innerWidth - 24),
        closeCallback: () => { refreshSelection = undefined; },
      });
      refreshSelection = renderAnchors;
    }

    function setup() {
      if (plugin.ready) return;
      L = window.L;
      const style = document.createElement('style');
      style.textContent = [
        '.ifd-export .ifd-row{display:flex;align-items:center;flex-wrap:wrap;gap:.45rem;margin:.45rem 0}',
        '.ifd-export .ifd-row select{max-width:100%}',
        '.ifd-export .ifd-groups{display:flex;flex-wrap:wrap;gap:.5rem;margin:.5rem 0}',
        '.ifd-export fieldset{flex:1 1 12rem;min-width:0}',
        '.ifd-export fieldset li{margin:.3rem 0;overflow-wrap:anywhere}',
        '.ifd-export fieldset li button{margin-right:.25rem}',
        '.ifd-export textarea{box-sizing:border-box;width:100%;font-family:monospace}',
        '.ifd-export .ifd-error{color:#ffaaa3}',
        '.ifd-export [hidden]{display:none}',
      ].join('\n');
      document.head.append(style);
      if (window.IITC?.toolbox?.addButton) {
        window.IITC.toolbox.addButton({ id, label: t.title, action: showDialog, icon: 'download' });
      } else {
        const link = document.createElement('a');
        link.href = '#';
        link.textContent = t.title;
        link.addEventListener('click', (event) => {
          event.preventDefault();
          showDialog();
        });
        document.getElementById('toolbox')?.append(link);
      }
      window.addHook?.('portalSelected', () => refreshSelection?.());
      plugin.ready = true;
    }

    setup.info = info;
    window.bootPlugins = window.bootPlugins || [];
    window.bootPlugins.push(setup);
    if (window.iitcLoaded) setup();
  }

  const info = typeof GM_info === 'object' && GM_info.script ? { script: GM_info.script } : {};
  const script = document.createElement('script');
  script.textContent = '(' + wrapper + ')(' + JSON.stringify(info) + ');';
  (document.head || document.documentElement).append(script);
  script.remove();
}());
