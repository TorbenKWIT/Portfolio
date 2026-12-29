#include <stdlib.h>
#include <stdint.h>
#include <math.h>
#include <emscripten/emscripten.h>

#include "cubiomes/biomes.h"
#include "cubiomes/generator.h"
#include "cubiomes/finders.h"
#include "cubiomes/util.h"

static Generator g_gen;
static SurfaceNoise g_sn;
static int g_sn_dim = DIM_UNDEF;
static int g_initialized = 0;
static unsigned char g_biome_colors[256][3];
static int g_colors_initialized = 0;

static inline int floor_div(int a, int b) {
    int q = a / b;
    int r = a % b;
    if (r != 0 && ((r < 0) != (b < 0))) {
        q -= 1;
    }
    return q;
}

static void ensure_colors(void) {
    if (!g_colors_initialized) {
        initBiomeColors(g_biome_colors);
        g_colors_initialized = 1;
    }
}

static void ensure_surface_noise(int dim) {
    if (g_sn_dim != dim) {
        initSurfaceNoise(&g_sn, dim, g_gen.seed);
        g_sn_dim = dim;
    }
}

EMSCRIPTEN_KEEPALIVE
void init_generator(int mc, uint32_t flags, uint32_t seed_lo, uint32_t seed_hi, int dim) {
    ensure_colors();
    uint64_t seed = ((uint64_t)seed_hi << 32) | (uint64_t)seed_lo;
    setupGenerator(&g_gen, mc, flags);
    applySeed(&g_gen, dim, seed);
    g_sn_dim = DIM_UNDEF;
    g_initialized = 1;
}

EMSCRIPTEN_KEEPALIVE
int gen_biome_tile(int scale, int x, int z, int w, int h, int y_block, uint8_t *out_rgba) {
    if (!g_initialized || !out_rgba || w <= 0 || h <= 0) {
        return -1;
    }

    // End dimension genEndScaled supports scales 1, 4, 16, 64 (not 256).
    if (g_gen.dim == DIM_END && scale == 256) {
        for (int iz = 0; iz < h; iz++) {
            for (int ix = 0; ix < w; ix++) {
                int bx = (x + ix) * 256;
                int bz = (z + iz) * 256;
                int id = getBiomeAt(&g_gen, 1, bx, 0, bz);
                size_t p = (size_t)(iz * w + ix) * 4;
                if (id >= 0 && id < 256) {
                    out_rgba[p + 0] = g_biome_colors[id][0];
                    out_rgba[p + 1] = g_biome_colors[id][1];
                    out_rgba[p + 2] = g_biome_colors[id][2];
                    out_rgba[p + 3] = 255;
                } else {
                    out_rgba[p + 0] = 24;
                    out_rgba[p + 1] = 24;
                    out_rgba[p + 2] = 28;
                    out_rgba[p + 3] = 255;
                }
            }
        }
        return 0;
    }

    int ry = (scale == 1) ? y_block : floor_div(y_block, 4);
    Range r;
    r.scale = scale;
    r.x = x;
    r.z = z;
    r.sx = w;
    r.sz = h;
    r.y = ry;
    r.sy = 1;

    int *cache = allocCache(&g_gen, r);
    if (!cache) {
        return -2;
    }

    int err = genBiomes(&g_gen, cache, r);
    if (err != 0) {
        free(cache);
        return err;
    }

    int total = w * h;
    for (int i = 0; i < total; i++) {
        int id = cache[i];
        size_t p = (size_t)i * 4;
        if (id >= 0 && id < 256) {
            out_rgba[p + 0] = g_biome_colors[id][0];
            out_rgba[p + 1] = g_biome_colors[id][1];
            out_rgba[p + 2] = g_biome_colors[id][2];
            out_rgba[p + 3] = 255;
        } else {
            out_rgba[p + 0] = 24;
            out_rgba[p + 1] = 24;
            out_rgba[p + 2] = 28;
            out_rgba[p + 3] = 255;
        }
    }

    free(cache);
    return 0;
}

EMSCRIPTEN_KEEPALIVE
int get_biome_at(int x, int y_block, int z) {
    if (!g_initialized) {
        return none;
    }
    return getBiomeAt(&g_gen, 1, x, y_block, z);
}

EMSCRIPTEN_KEEPALIVE
int get_approx_height(int x, int z) {
    if (!g_initialized) {
        return -9999;
    }
    if (g_gen.dim == DIM_OVERWORLD && g_gen.mc >= MC_1_18) {
        ensure_surface_noise(DIM_OVERWORLD);
        float y = 64.0f;
        int sx = floor_div(x, 4);
        int sz = floor_div(z, 4);
        if (mapApproxHeight(&y, NULL, &g_gen, &g_sn, sx, sz, 1, 1) == 0) {
            return (int)lroundf(y);
        }
        return -9999;
    }
    if (g_gen.dim == DIM_END) {
        return getEndSurfaceHeight(g_gen.mc, g_gen.seed, x, z);
    }
    return -9999;
}

EMSCRIPTEN_KEEPALIVE
int find_structures_in_region(
    int struct_type,
    int min_x,
    int min_z,
    int max_x,
    int max_z,
    int *out_xy,
    int max_out
) {
    if (!g_initialized || !out_xy || max_out <= 0) {
        return 0;
    }

    if (struct_type == Mineshaft) {
        if (g_gen.dim != DIM_OVERWORLD) {
            return 0;
        }
        int min_cx = floor_div(min_x, 16);
        int min_cz = floor_div(min_z, 16);
        int max_cx = floor_div(max_x, 16);
        int max_cz = floor_div(max_z, 16);
        int cw = max_cx - min_cx + 1;
        int ch = max_cz - min_cz + 1;
        if (cw <= 0 || ch <= 0) {
            return 0;
        }
        Pos *buf = (Pos *)malloc((size_t)max_out * sizeof(Pos));
        if (!buf) {
            return 0;
        }
        int n = getMineshafts(g_gen.mc, g_gen.seed, min_cx, min_cz, cw, ch, buf, max_out);
        int count = 0;
        for (int i = 0; i < n && count < max_out; i++) {
            int bx = buf[i].x * 16 + 8;
            int bz = buf[i].z * 16 + 8;
            if (bx >= min_x && bx <= max_x && bz >= min_z && bz <= max_z) {
                out_xy[count * 2 + 0] = bx;
                out_xy[count * 2 + 1] = bz;
                count++;
            }
        }
        free(buf);
        return count;
    }

    StructureConfig sconf;
    if (!getStructureConfig(struct_type, g_gen.mc, &sconf)) {
        return 0;
    }
    if (sconf.dim != g_gen.dim) {
        return 0;
    }

    int reg_blocks = (int)sconf.regionSize * 16;
    if (reg_blocks <= 0) {
        return 0;
    }

    int reg_min_x = floor_div(min_x, reg_blocks);
    int reg_max_x = floor_div(max_x, reg_blocks);
    int reg_min_z = floor_div(min_z, reg_blocks);
    int reg_max_z = floor_div(max_z, reg_blocks);

    if (struct_type == End_City) {
        ensure_surface_noise(DIM_END);
    }

    int count = 0;
    for (int rz = reg_min_z; rz <= reg_max_z && count < max_out; rz++) {
        for (int rx = reg_min_x; rx <= reg_max_x && count < max_out; rx++) {
            Pos pos;
            if (!getStructurePos(struct_type, g_gen.mc, g_gen.seed, rx, rz, &pos)) {
                continue;
            }
            if (pos.x < min_x || pos.x > max_x || pos.z < min_z || pos.z > max_z) {
                continue;
            }
            if (!isViableStructurePos(struct_type, &g_gen, pos.x, pos.z, 0)) {
                continue;
            }
            if (g_gen.mc >= MC_1_18 && g_gen.dim == DIM_OVERWORLD) {
                if (!isViableStructureTerrain(struct_type, &g_gen, pos.x, pos.z)) {
                    continue;
                }
            }
            if (struct_type == End_City) {
                if (!isViableEndCityTerrain(&g_gen, &g_sn, pos.x, pos.z)) {
                    continue;
                }
            }
            out_xy[count * 2 + 0] = pos.x;
            out_xy[count * 2 + 1] = pos.z;
            count++;
        }
    }

    return count;
}

EMSCRIPTEN_KEEPALIVE
int find_strongholds(int max_count, int *out_xy) {
    if (!g_initialized || !out_xy || max_count <= 0 || g_gen.dim != DIM_OVERWORLD) {
        return 0;
    }
    StrongholdIter sh;
    initFirstStronghold(&sh, g_gen.mc, g_gen.seed);
    int count = 0;
    while (count < max_count && nextStronghold(&sh, &g_gen) > 0) {
        out_xy[count * 2 + 0] = sh.pos.x;
        out_xy[count * 2 + 1] = sh.pos.z;
        count++;
    }
    return count;
}

EMSCRIPTEN_KEEPALIVE
int get_world_spawn(int *out_xy) {
    if (!g_initialized || !out_xy || g_gen.dim != DIM_OVERWORLD) {
        return 0;
    }
    Pos p = getSpawn(&g_gen);
    out_xy[0] = p.x;
    out_xy[1] = p.z;
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int is_slime_chunk(int chunk_x, int chunk_z) {
    if (!g_initialized) {
        return 0;
    }
    return isSlimeChunk(g_gen.seed, chunk_x, chunk_z) ? 1 : 0;
}

EMSCRIPTEN_KEEPALIVE
int get_biome_color(int biome_id) {
    ensure_colors();
    if (biome_id < 0 || biome_id >= 256) {
        return 0x18181c;
    }
    return ((int)g_biome_colors[biome_id][0] << 16)
         | ((int)g_biome_colors[biome_id][1] << 8)
         | ((int)g_biome_colors[biome_id][2]);
}

EMSCRIPTEN_KEEPALIVE
const char *get_biome_name(int biome_id) {
    int mc = g_initialized ? g_gen.mc : MC_NEWEST;
    const char *name = biome2str(mc, biome_id);
    return name ? name : "unknown";
}
