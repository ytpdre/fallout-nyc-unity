#!/usr/bin/env python3
"""从 game/index.html 生成渣机版 index-lite.html：源码级压缩纹理/渲染开销。"""
import sys, re

TSCALE = 0.4  # 纹理尺寸缩放：内存 ~ x0.16

def make(src_path, dst_path):
    s = open(src_path, encoding='utf-8', errors='replace').read()
    changes = []

    def rep(old, new, label, count=None):
        nonlocal s
        n = s.count(old)
        if n == 0:
            changes.append((label, 0)); return
        s = s.replace(old, new)
        changes.append((label, n if count is None else min(n, count)))

    # 1) 纹理 canvas 统一缩放（X.canvas 工厂）
    rep("c.width = w; c.height = h || w;",
        f"c.width = Math.max(32, Math.round(w*{TSCALE})); c.height = Math.max(32, Math.round((h||w)*{TSCALE}));",
        "X.canvas 缩放")
    # 其它两套纹理系统的 canvas（LB/材质系统）
    rep("c.width = w; c.height = h;",
        f"c.width = Math.max(32, Math.round(w*{TSCALE})); c.height = Math.max(32, Math.round(h*{TSCALE}));",
        "canvas(w,h) 缩放")

    # 2) 关各向异性
    rep("let maxAniso = 8;", "let maxAniso = 1;", "maxAniso→1")
    rep("maxAniso = 8;", "maxAniso = 1;", "maxAniso→1(b)")

    # 3) 关 mipmap（全部出现处）
    rep("generateMipmaps = true", "generateMipmaps = false", "关 mipmap")
    rep("LinearMipmapLinearFilter", "LinearFilter", "minFilter→Linear")

    # 4) 极限 Low 档参数
    rep("pr: () => 0.8, sizePx: 5, drawDist: 550, drawDistMaxR: 30, lod: 0.6, hlod: 0.7",
        "pr: () => 0.6, sizePx: 7, drawDist: 260, drawDistMaxR: 40, lod: 0.4, hlod: 0.5",
        "Low 档再压")

    # 5) 几何/光线加法上限压低（SMOKE 级别的 20000/4000）
    rep("maxAddTris: 120000", "maxAddTris: 20000", "maxAddTris↓")
    rep("maxRays: 60000", "maxRays: 4000", "maxRays↓")
    rep("maxRays: 40000", "maxRays: 3000", "maxRays↓(b)")

    open(dst_path, 'w', encoding='utf-8').write(s)
    print(f"生成 {dst_path}: {len(s)} 字节")
    for label, n in changes:
        print(f"  {label}: {n} 处")

if __name__ == '__main__':
    make(sys.argv[1], sys.argv[2])
