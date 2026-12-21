#!/usr/bin/env python3
"""把 OSM 数据渲染成站点配色的矢量地图：python3 scripts/map-render.py

输出 src/assets/map/neighbourhood.svg，由 src/components/ShopMap.astro 内联到页面。

要先拿到数据。OSM 官方 API 单次上限 5 万要素，学院周边 4 公里见方要切成四块再合并：

    for i in 1 2 3 4; do  # 121.395–121.479 / 31.091–31.163，切成 4 块
      curl -o /tmp/tile_$i.xml "https://api.openstreetmap.org/api/0.6/map?bbox=..."
    done
    python3 -c "..."   # 按 id 去重合并成 /tmp/osm4k.xml

（合并脚本见仓库提交记录；国内直连要挂代理时加 `-x http://127.0.0.1:7890`。）
数据下到 4 公里，图现在只渲染街区尺度的一段（LON0..LAT1 这几个常量），
以后收远的店把窗口放大即可，不用重新下载。
重跑脚本会覆盖 SVG；改了门店或坐标就重跑一次。

坐标来源：门店用百度地图 POI（按店名/门牌查），再用华泾一带 7 个 OSM 地标
（镇政府、派出所、龙湖天街、亚朵、华泾广场、逸夫小学、华泾小学）拟合
BD09MC → WGS84 的偏差，残差约 30 米。
"""
import math
import sys
import xml.etree.ElementTree as ET

OSM = sys.argv[1] if len(sys.argv) > 1 else "/tmp/osm.xml"
OUT = "public/map/neighbourhood.svg"
PINS = "src/assets/map/pins.json"

W = 1200.0
LON0, LON1 = 121.4160, 121.4522
LAT0, LAT1 = 31.0950, 31.1460
M_LAT = 110574.0
M_LON = 111320.0 * math.cos(math.radians((LAT0 + LAT1) / 2))
SPAN = (LON1 - LON0) * M_LON
H = W * ((LAT1 - LAT0) * M_LAT) / SPAN
SCALE = W / SPAN  # 每米像素数

CAMPUS = (31.126958, 121.436930)
# (slug, 图上名字, 纬度, 经度, 所在街道, 街的哪一侧 s=南 n=北)
SHOPS = [
    ("yunxi-jiujia", "云西酒家", 31.123970, 121.442079, "建华路", "s"),
    ("huajing-jiachangcai", "华泾家常菜", 31.123021, 121.439863, "建华路", "s"),
    # 南京汤包店在建华路南侧、交叉小路东侧；原始 POI 偏到北侧且自动吸附落在小路上，手工校正到南侧临街
    ("nanjing-tangbaodian", "南京汤包店", 31.1228346, 121.4407367, "建华路", "s"),
    ("huji-guotie", "胡记锅贴", 31.128805, 121.445465, "华发路", "s"),
    ("suzhou-cangshu-yangrou", "苏州藏书羊肉面馆", 31.128817, 121.445159, "华发路", "s"),
    ("niuboshi-niurou", "牛博士牛肉汤馆", 31.128812, 121.445042, "华发路", "s"),
    ("longmianwang-hangzhou-xiaochi", "笼面王·杭州小吃", 31.128724, 121.443496, "华发路", "s"),
    ("chengdu-yuzhuang", "成都鱼庄", 31.128869, 121.449260, "华发路", "s"),
    ("yigou-hundunmian", "一碗勾馄面", 31.128872, 121.449385, "华发路", "s"),
    ("laoshihui-jiujia", "佬食汇酒家", 31.1288965, 121.4497716, "华发路", "s"),
    ("niumaixiang-niuroumian", "牛麦香·红烧牛肉面", 31.127449, 121.430825, "业祥路", "n"),
    ("youziyouwei-jiangxixiaochao", "有滋有味·江西小炒", 31.126606, 121.429570, "业祥路", "s"),
    ("xibeihong-lamian", "西北红拉面", 31.137865, 121.437678, "罗香路", "s"),
    ("xiaominhang-jizhou", "小闵行鸡粥店", 31.137682, 121.436937, "罗香路", "s"),
    # 赣湘小炒原 POI 落在华泾港河道中心线上；按实地位置手工放到华泾港桥头西南侧、莘朱路南侧陆地
    ("ganxiang-xiaochao", "赣湘小炒", 31.1262405, 121.4224557, "莘朱路", "s"),
    # 四川饭店在朱行路西侧路边（原 POI 偏西像在小区里），手工向东校正到临街
    ("sichuan-fandian", "四川饭店", 31.1263185, 121.4215507, "莘朱路", "s"),
    # 景联路绿亮园区，超出步行 20 分钟范围；用蓝色图钉区分
    ("haozailai-lucai", "好再来鲁菜馆", 31.102325, 121.444316, "景联路", "s"),
]

FAR_SLUGS = {"haozailai-lucai"}


def px(lat, lon):
    return (lon - LON0) * M_LON * SCALE, (LAT1 - lat) * M_LAT * SCALE


root = ET.parse(OSM).getroot()
nodes = {n.get("id"): (float(n.get("lat")), float(n.get("lon"))) for n in root.findall("node")}
ways = {
    w.get("id"): (
        {t.get("k"): t.get("v") for t in w.findall("tag")},
        [nd.get("ref") for nd in w.findall("nd")],
    )
    for w in root.findall("way")
}


def project(refs):
    pts = [px(*nodes[r]) for r in refs if r in nodes]
    return pts if len(pts) >= 2 else None


def rdp(pts, eps):
    """道格拉斯-普克抽稀，地图 1 像素≈2 米，略掉亚像素级的抖动可以省下大半体积。"""
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    norm = math.hypot(dx, dy) or 1e-9
    idx, dmax = 0, 0.0
    for i in range(1, len(pts) - 1):
        d = abs(dy * (pts[i][0] - x1) - dx * (pts[i][1] - y1)) / norm
        if d > dmax:
            idx, dmax = i, d
    if dmax <= eps:
        return [pts[0], pts[-1]]
    return rdp(pts[: idx + 1], eps)[:-1] + rdp(pts[idx:], eps)


def path_of(pts, close=False, eps=1.1):
    if len(pts) > 3:
        pts = rdp(pts, eps)
    d = "M" + "L".join(f"{x:.0f} {y:.0f}" for x, y in pts)
    return d + ("Z" if close else "")


MARGIN = 220


def in_view(pts, m=MARGIN):
    return any(-m <= x <= W + m and -m <= y <= H + m for x, y in pts)


ROAD_ORDER = ["footway", "path", "cycleway", "steps", "service", "residential",
              "unclassified", "pedestrian", "living_street", "tertiary", "secondary",
              "primary", "trunk_link", "motorway_link", "trunk", "motorway"]
ROAD_STYLE = {
    "motorway": (12.0, "#52402b"), "trunk": (10.0, "#52402b"),
    "motorway_link": (7.0, "#433426"), "trunk_link": (7.0, "#433426"),
    "primary": (8.5, "#4c3d2d"), "secondary": (6.8, "#48392b"),
    "tertiary": (5.6, "#4a4031"), "unclassified": (4.2, "#3e3529"),
    "residential": (3.8, "#463c31"), "service": (2.4, "#3a332a"),
    "living_street": (3.8, "#463c31"), "pedestrian": (3.2, "#3b332a"),
    "footway": (1.5, "#2d2822"), "path": (1.3, "#2b2621"),
    "cycleway": (1.7, "#2f2a23"), "steps": (2.0, "#342e27"),
}
DASHED = {"footway", "path", "steps", "cycleway"}
RIVER_W = {"黄浦江": 420.0, "淀浦河": 24.0, "华泾港": 16.0, "春申港": 14.0}
CORE_R = 900.0  # 只在学院这个半径内画建筑轮廓，远处的只留路网
ccx, ccy = px(*CAMPUS)

buildings, roads, water_polys, water_lines, greens = [], [], [], [], []
for _wid, (tags, refs) in ways.items():
    pts = project(refs)
    if not pts:
        continue
    if tags.get("highway"):
        roads.append((tags["highway"], pts, tags.get("name")))
    if "building" in tags and len(pts) >= 3:
        if min(math.hypot(x - ccx, y - ccy) for x, y in pts) < CORE_R * SCALE:
            buildings.append(pts)
    if tags.get("natural") == "water" and len(pts) >= 3:
        ws = [p[0] for p in pts]
        hs = [p[1] for p in pts]
        if (max(ws) - min(ws)) < W * 1.2 and (max(hs) - min(hs)) < H * 1.2:
            water_polys.append(pts)
    if tags.get("waterway") in ("river", "canal", "stream", "ditch"):
        w = float(tags.get("width", 0) or 0) or RIVER_W.get(tags.get("name", ""), 13.0)
        water_lines.append((max(7.0, w * SCALE), pts))
    if (tags.get("leisure") in ("park", "garden")
            or tags.get("landuse") in ("grass", "forest")
            or tags.get("natural") in ("wood", "scrub")):
        ws = [p[0] for p in pts]
        hs = [p[1] for p in pts]
        if len(pts) >= 3 and (max(ws) - min(ws)) < W * 1.2 and (max(hs) - min(hs)) < H * 1.2:
            greens.append(pts)

by_name = {}
for _hw, _pts, _name in roads:
    if _name:
        by_name.setdefault(_name, []).append(_pts)


def box(x, y, w, h):
    return (x, y, x + w, y + h)


def hit(a, b, pad=0):
    return not (a[2] + pad < b[0] or b[2] + pad < a[0] or a[3] + pad < b[1] or b[3] + pad < a[1])


def rotated_box(cx, cy, w, h, angle):
    """旋转文字的轴对齐包围盒；路名是斜的，不能拿未旋转的宽高去查重叠。"""
    t = math.radians(angle)
    half_w = abs(w * math.cos(t)) / 2 + abs(h * math.sin(t)) / 2
    half_h = abs(w * math.sin(t)) / 2 + abs(h * math.cos(t)) / 2
    return (cx - half_w, cy - half_h, cx + half_w, cy + half_h)


def nearest_other_road(cx, cy, own_name):
    """候选点到其他道路的最短距离；用来避免把路名标在十字路口。"""
    best = 1e9
    for other, polys in by_name.items():
        if other == own_name:
            continue
        for poly in polys:
            for i in range(len(poly) - 1):
                c = seg_closest((cx, cy), poly[i], poly[i + 1])
                d = math.hypot(c[0] - cx, c[1] - cy)
                if d < best:
                    best = d
    return best


def label_box(x, y, text, size, anchor):
    w = len(text) * size
    h = size * 1.3
    if anchor == "start":
        return box(x, y - h / 2, w, h)
    if anchor == "end":
        return box(x - w, y - h / 2, w, h)
    return box(x - w / 2, y - h / 2, w, h)


def seg_closest(p, a, b):
    """点 p 在线段 ab 上的最近点"""
    ax, ay = a
    dx, dy = b[0] - ax, b[1] - ay
    if dx == 0 and dy == 0:
        return a
    t = max(0.0, min(1.0, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy)))
    return (ax + t * dx, ay + t * dy)


def street_point(p, street):
    """门店到所在街道中心线最近的点"""
    best = None
    for poly in by_name.get(street, []):
        for i in range(len(poly) - 1):
            c = seg_closest(p, poly[i], poly[i + 1])
            d = math.hypot(c[0] - p[0], c[1] - p[1])
            if best is None or d < best[0]:
                best = (d, c)
    return best


# 部分门店的 POI 坐标落在街道中心线附近（例如百度 POI 转换误差），
# 自动吸附到所属街道中心线后，再按 side（s=南侧/n=北侧）垂直偏移到临街一排。
# 但它的假设并不适合所有店：在弄堂深处、POI 已在路北侧、或 POI 误差落到河道里的店，
# 自动吸附会把人搬到错误位置，因此统一放进 NO_SNAP_SLUGS，使用原始/人工校正坐标。
SNAP_PX = 24.0            # 约 69 米（当前 1200px 图宽下 0.348px/m）；只在 POI 落在中心线附近时触发
SOUTH_OFFSET = 24 * SCALE  # 往南 24 米（临街那排房子）
HEAD_R = 11.0               # 针头半径
PIN_H = 27.0               # 针尖到针头圆心的距离：针尖才是门店的真实位置

# 明确不参与街边吸附的店：
# - 云西酒家：在菜市场后面的弄堂里，POI 离建华路约 55 米；旧阈值 14px 时本来不动，
#   放宽到 24px 后被误吸到建华路南侧，南移约 80 米，改用原始坐标；
# - 南京汤包店：实际在建华路南侧，自动吸附的垂直偏移会把它落到交叉小路中间，使用手工校正坐标；
# - 赣湘小炒：原 POI 落在华泾港河道中心线上，使用手工校正的桥头西南侧坐标；
# - 四川饭店：原 POI 偏西像在小区里面，手工向东校正到朱行路西侧路边。
# 华泾家常菜的原始 POI 本来就在建华路临街范围内，仍参与自动吸附（s → 南侧）。
NO_SNAP_SLUGS = {"yunxi-jiujia", "nanjing-tangbaodian", "ganxiang-xiaochao", "sichuan-fandian"}

placed = []
for slug, label, lat, lon, street, side in SHOPS:
    p = px(lat, lon)
    snapped = None if slug in NO_SNAP_SLUGS else street_point(p, street)
    if snapped and snapped[0] < SNAP_PX:
        shift = SOUTH_OFFSET if side == "s" else -SOUTH_OFFSET
        x, y = snapped[1][0], snapped[1][1] + shift
    else:
        x, y = p
    placed.append((slug, label, x, y))

ccx, ccy = px(*CAMPUS)

S = [
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" '
    f'role="group" aria-label="学院周边餐馆位置图" class="map-svg" '
    f'data-map-meters="{SPAN:.0f}">',
    f'<rect width="{W:.0f}" height="{H:.0f}" fill="#14100c"/>',
    '<defs><radialGradient id="map-vignette" cx="50%" cy="50%" r="72%">'
    '<stop offset="52%" stop-color="#14100c" stop-opacity="0"/>'
    '<stop offset="100%" stop-color="#14100c" stop-opacity="0.9"/>'
    "</radialGradient>"
    '<radialGradient id="campus-glow">'
    '<stop offset="0%" stop-color="#f2c14e" stop-opacity="0.3"/>'
    '<stop offset="70%" stop-color="#f2c14e" stop-opacity="0.08"/>'
    '<stop offset="100%" stop-color="#f2c14e" stop-opacity="0"/>'
    "</radialGradient></defs>",
]

S.append('<g class="map-greens">')
for pts in greens:
    if in_view(pts):
        S.append(f'<path d="{path_of(pts, True)}" fill="#1c2619"/>')
S.append("</g>")

S.append('<g class="map-water">')
for pts in water_polys:
    if in_view(pts):
        S.append(f'<path d="{path_of(pts, True)}" fill="#182329"/>')
for w, pts in water_lines:
    if in_view(pts):
        S.append(f'<path d="{path_of(pts)}" fill="none" stroke="#182329" stroke-width="{w:.0f}" '
                 'stroke-linecap="round" stroke-linejoin="round"/>')
S.append("</g>")

S.append('<g class="map-buildings">')
S.append(f'<path d="{"".join(path_of(p, True, 1.4) for p in buildings if in_view(p))}" '
         'fill="#221b14" stroke="#2a221a" stroke-width="0.6"/>')
S.append("</g>")

casing, fills = {}, {}
for hw, pts, _name in roads:
    if not in_view(pts):
        continue
    cls = hw if hw in ROAD_STYLE else "service"
    casing.setdefault(cls, []).append(path_of(pts, eps=1.6))
    fills.setdefault(cls, []).append(path_of(pts, eps=1.6))

S.append('<g class="map-roads" fill="none" stroke-linecap="round" stroke-linejoin="round">')
for hw in ROAD_ORDER + sorted(set(casing) - set(ROAD_ORDER)):
    if hw in casing:
        w = ROAD_STYLE.get(hw, (2.0, ""))[0]
        S.append(f'<path d="{"".join(casing[hw])}" stroke="#0d0a07" stroke-width="{w + 2:.0f}"/>')
for hw in ROAD_ORDER + sorted(set(fills) - set(ROAD_ORDER)):
    if hw in fills:
        w, col = ROAD_STYLE.get(hw, (2.0, "#362f26"))
        dash = ' stroke-dasharray="4 4"' if hw in DASHED else ""
        S.append(f'<path d="{"".join(fills[hw])}" stroke="{col}" stroke-width="{w:.0f}"{dash}/>')
S.append("</g>")

# ---- 街道名：在同一条路的多个位置里挑一个离餐馆最远的，避免压到红点和标签 ----
LABEL_ROADS = {
    "沪闵路", "虹梅南路", "龙吴路", "银都路", "金都路", "春申路", "老沪闵路",
    "景洪路", "景联路", "华泾路", "华发路", "建华路", "业祥路", "罗香路",
    "长华路", "徐梅路", "朱梅路", "曹联路", "景东路",
               "外环高速", "龙吴路", "淀浦河", "华泾港", "朱梅路", "徐梅路", "龙腾大道",
               "罗秀路"}
for _hw, _pts, _name in roads:
    if _name and _hw not in ("service", "footway", "path", "steps", "cycleway"):
        LABEL_ROADS.add(_name)
pins = [(x, y) for _s, _l, x, y in placed]

S.append('<g class="map-roadnames" font-family="PingFang SC, Noto Sans SC, sans-serif">')
street_boxes = []
pin_clear = [box(x - 14, y - PIN_H - HEAD_R - 6, HEAD_R * 2 + 28, PIN_H + HEAD_R * 2 + 16) for x, y in pins]
for name in LABEL_ROADS:
    polys = by_name.get(name, [])
    total_len = sum(
        math.hypot(poly[i + 1][0] - poly[i][0], poly[i + 1][1] - poly[i][1])
        for poly in polys
        for i in range(len(poly) - 1)
    )
    max_labels = 3 if total_len > 900 else 2 if total_len > 450 else 1
    candidates = []
    for poly in polys:
        for i in range(len(poly) - 1):
            (x1, y1), (x2, y2) = poly[i], poly[i + 1]
            seg = math.hypot(x2 - x1, y2 - y1)
            steps = max(1, int(seg // 34))
            for k in range(steps):
                t = (k + 0.5) / steps
                cx, cy = x1 + (x2 - x1) * t, y1 + (y2 - y1) * t
                if not (110 < cx < W - 110 and 60 < cy < H - 55):
                    continue
                ang = math.degrees(math.atan2(y2 - y1, x2 - x1))
                if ang > 90:
                    ang -= 180
                if ang < -90:
                    ang += 180
                w = len(name) * 15.5
                b = rotated_box(cx, cy, w, 18.0, ang)
                # 路名之间、路名与店名/图钉之间都留出足够空隙；宁可少写一条也不叠字
                if any(hit(b, t_, 22) for t_ in street_boxes):
                    continue
                if any(hit(b, p, 6) for p in pin_clear):
                    continue
                clear = min((math.hypot(px_ - cx, py_ - cy) for px_, py_ in pins), default=999)
                cross = nearest_other_road(cx, cy, name)
                score = (
                    min(clear, 260)
                    - (0.15 * abs(cy - H / 2))
                    - (120 if cross < 30 else 0)
                )
                candidates.append((score, cx, cy, ang, b))

    candidates.sort(reverse=True)
    chosen = []
    for _score, cx, cy, ang, b in candidates:
        if len(chosen) >= max_labels:
            break
        if any(hit(b, other[4], 30) for other in chosen):
            continue
        if any(math.hypot(cx - other[1], cy - other[2]) < 260 for other in chosen):
            continue
        chosen.append((_score, cx, cy, ang, b))
        street_boxes.append(b)

    for _score, cx, cy, ang, b in chosen:
        S.append(f'<text x="{cx:.0f}" y="{cy:.0f}" font-size="14.5" fill="#8f7c66" text-anchor="middle" '
                 f'dominant-baseline="middle" transform="rotate({ang:.1f} {cx:.0f} {cy:.0f})" '
                 f'letter-spacing="2.5" opacity="0.85">{name}</text>')
S.append("</g>")

S.append(f'<rect width="{W:.0f}" height="{H:.0f}" fill="url(#map-vignette)" pointer-events="none"/>')

# ---- 餐馆：大头针 ----
taken = [box(ccx - 34, ccy - 34, 68, 68)] + street_boxes
for _slug, _label, x, y in placed:
    taken.append(box(x - HEAD_R - 4, y - PIN_H - HEAD_R - 4, HEAD_R * 2 + 8, PIN_H + HEAD_R * 2 + 10))

S.append('<g class="map-pins" font-family="PingFang SC, Noto Sans SC, sans-serif">')
for slug, label, x, y in placed:
    head_y = y - PIN_H          # 针头圆心
    far = " is-far" if slug in FAR_SLUGS else ""
    fill = "#4b8fd6" if slug in FAR_SLUGS else "#d34731"
    S.append(f'<a href="{{{{base}}}}restaurants/{slug}/" class="map-pin{far}" data-map-slug="{slug}">')
    S.append(f"<title>{label}</title>")
    S.append(f'<ellipse cx="{x:.0f}" cy="{y + 1:.0f}" rx="3.2" ry="1.4" fill="#0b0806" opacity="0.45"/>')
    # 针脚：一根灰色细直线，末端压在门店位置上
    S.append(f'<path d="M{x:.0f} {y:.0f}V{head_y + 2:.0f}" stroke="#9b938a" '
             'stroke-width="2.2" stroke-linecap="round"/>')
    S.append(f'<circle cx="{x:.0f}" cy="{head_y:.0f}" r="{HEAD_R}" fill="{fill}" '
             'stroke="#fbf0dc" stroke-width="2.2"/>')
    S.append("</a>")
S.append("</g>")

# ---- 店名：从针头往外试位置，撞上就换方向，远了拉引导线 ----
CANDIDATES = []
for radius in (18, 26, 36, 48, 62, 78):
    for ang in (30, 150, 0, 180, -30, -150, 60, 120, -60, -120, -90):
        a = math.radians(ang)
        CANDIDATES.append((radius * math.cos(a), radius * math.sin(a) * 0.8))

S.append('<g class="map-shopnames" font-family="PingFang SC, Noto Sans SC, sans-serif">')
for slug, label, x, y in placed:
    size = 14.0
    best = None
    for dx, dy in CANDIDATES:
        anchor = "start" if dx > 5 else "end" if dx < -5 else "middle"
        lx, ly = x + dx, y - PIN_H + dy
        b = label_box(lx, ly, label, size, anchor)
        if b[0] < 10 or b[2] > W - 10 or b[1] < 10 or b[3] > H - 10:
            continue
        if any(hit(b, t, 7) for t in taken):
            continue
        best = (lx, ly, anchor, b, dx, dy)
        break
    if best is None:
        lx, ly = x + 16, y - PIN_H - 14
        best = (lx, ly, "start", label_box(lx, ly, label, size, "start"), 16, -14)
    lx, ly, anchor, b, dx, dy = best
    taken.append(b)
    if math.hypot(dx, dy) > 22:
        ex = lx - 6 if anchor == "start" else lx + 6 if anchor == "end" else lx
        S.append(f'<path d="M{x:.0f} {y - PIN_H:.0f}L{ex:.0f} {ly:.0f}" stroke="#7d6a56" '
                 'stroke-width="1" opacity="0.65"/>')
    # 店名单独也是一个链接：垫一块透明矩形扩大点击面积，挨得近的两家才好点
    far = " is-far" if slug in FAR_SLUGS else ""
    S.append(f'<a href="{{{{base}}}}restaurants/{slug}/" class="map-label{far}" data-map-slug="{slug}">')
    S.append(f"<title>{label}</title>")
    S.append(f'<rect x="{b[0] - 3:.0f}" y="{b[1] - 2:.0f}" width="{b[2] - b[0] + 6:.0f}" '
             f'height="{b[3] - b[1] + 4:.0f}" fill="transparent" pointer-events="all"/>')
    S.append(f'<text x="{lx:.0f}" y="{ly:.0f}" font-size="{size}" fill="#fbf0dc" text-anchor="{anchor}" '
             'dominant-baseline="middle" stroke="#14100c" stroke-width="3.6" paint-order="stroke" '
             f'stroke-linejoin="round">{label}</text>')
    S.append("</a>")
S.append("</g>")

# ---- 学院：圆形徽章 + 五角星 ----
BADGE_R = 24.0
S.append('<g class="map-campus" font-family="PingFang SC, Noto Sans SC, sans-serif">')
S.append(f'<circle cx="{ccx:.0f}" cy="{ccy:.0f}" r="{BADGE_R + 16:.0f}" fill="url(#campus-glow)"/>')
S.append(f'<circle cx="{ccx:.0f}" cy="{ccy:.0f}" r="{BADGE_R:.0f}" fill="#fbeecb" stroke="#14100c" stroke-width="2.4"/>')
star = []
for i in range(10):
    ang = math.radians(-90 + i * 36)
    r = 15.0 if i % 2 == 0 else 6.4
    star.append(f"{ccx + r * math.cos(ang):.1f},{ccy + r * math.sin(ang):.1f}")
S.append(f'<polygon points="{" ".join(star)}" fill="#d98a34"/>')
S.append(f'<text x="{ccx:.0f}" y="{ccy + BADGE_R + 17:.0f}" font-size="16" font-weight="600" '
         'fill="#f7e6bf" text-anchor="middle" stroke="#14100c" stroke-width="4" paint-order="stroke" '
         'stroke-linejoin="round" letter-spacing="1">上海创智学院</text>')
S.append("</g>")

S.append("</svg>")
svg = "\n".join(S)
with open(OUT, "w", encoding="utf-8") as fh:
    fh.write(svg)

import json
with open(PINS, "w", encoding="utf-8") as fh:
    json.dump([shop[0] for shop in SHOPS], fh, ensure_ascii=False)
print(f"{OUT}: {len(svg) / 1024:.0f} KB, {len(buildings)} 栋建筑, {len(SHOPS)} 家店")
