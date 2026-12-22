import FloType from '#/cache/config/FloType.js';
import LocType from '#/cache/config/LocType.js';
import NpcType from '#/cache/config/NpcType.js';
import { LocShape } from '#/engine/routefinder/flags.js';
import BlobStore from '#/io/BlobStore.js';
import Packet from '#/io/Packet.js';
import { printWarning } from '#/util/Logger.js';
import { BinReader, BinWriter, sameBytes } from '#tools/pack/core/Bin.js';
import { Build } from '#tools/pack/core/Packer.js';
import { image, spriteJag } from '#tools/pack/sprite/Images.js';

const refColors = [
    [0x00000038, 0x00988b8a], // debugname=cliff overlay=true occlude=true rgb=0xaaaaaa
    [0x00000016, 0x002e2929], // debugname=cliff2 overlay=true occlude=true rgb=0x444444
    [0x00000022, 0x00615856], // debugname=cliff3 overlay=true occlude=true rgb=0x666666
    [0x0000002d, 0x007c6f6f], // debugname=cliff4 overlay=true occlude=true rgb=0x888888
    [0x00000000, 0x003b1c0c], // debugname=woodenfloor overlay=true occlude=true rgb=0x000000 texture=
    [0x00000000, 0x0050648d], // debugname=water overlay=true occlude=true rgb=0x000000 texture=
    [0x00000000, 0x001f6348], // debugname=gungywater overlay=true occlude=true rgb=0x000000 texture=
    [0x0000001e, 0x003e3837], // debugname=greyroof overlay=true occlude=true rgb=0x5b5b5b
    [0x01500053, 0x00c3c4bb], // debugname=desertroof overlay=true occlude=true rgb=0xfffff5
    [0x0000001a, 0x00393434], // debugname=road overlay=true occlude=true rgb=0x505050
    [0x0000000b, 0x00332d2d], // debugname=darkstone overlay=true occlude=true rgb=0x222222
    [0x00000000, 0x003f3934], // debugname=pebblefloor overlay=true occlude=true rgb=0x000000 texture=
    [0x0000a822, 0x00802d29], // debugname=redfloor overlay=true occlude=true rgb=0x993333
    [0x0090ec0c, 0x004a390f], // debugname=mudfloor overlay=true occlude=true rgb=0x3d2b0b
    [0x0090ec0c, 0x001b1409], // debugname=mudfloor_bump overlay=true occlude=true rgb=0x3d2b0b
    [0x00715411, 0x006e4804], // debugname=mudfloor2 overlay=true occlude=true rgb=0x663300
    [0x00715411, 0x005b3b03], // debugname=mudfloor2_bump overlay=true occlude=true rgb=0x663300
    [0x03815422, 0x001d0482], // debugname=bluefloor overlay=true occlude=true rgb=0x0000cc
    [0x00000000, 0x00e35f15], // debugname=lava overlay=true occlude=true rgb=0x000000 texture=
    [0x00000000, 0x004e4d50], // debugname=marble overlay=true occlude=true rgb=0x000000 texture=
    [0x00915419, 0x00725e04], // debugname=sandfloor overlay=true occlude=true rgb=0x996600
    [0x00a09419, 0x006b5f2e], // debugname=l_brownfloor1 overlay=true occlude=true rgb=0x6d5b2b
    [0x00a09419, 0x00716a31], // debugname=l_brownfloor1_bump overlay=true occlude=true rgb=0x6d5b2b
    [0x00000000, 0x00a39570], // debugname=cliff_textured overlay=true occlude=true rgb=0x000000 texture=
    [0x00b09435, 0x00afa338], // debugname=sand_cliff overlay=true occlude=true rgb=0xcbba76
    [0x00c06821, 0x00787243], // debugname=sand_rock overlay=true occlude=true rgb=0x827944
    [0x00000000, 0x00282111], // debugname=oldbrick overlay=true occlude=true rgb=0x000000 texture=
    [0x00000000, 0x00595650], // debugname=brick overlay=true occlude=true rgb=0x000000 texture=
    [0x01611c14, 0x0028560a], // debugname=grass overlay=true occlude=true rgb=0x35720a
    [0x0150004f, 0x00beb7b6], // debugname=ice_overlay overlay=true occlude=true rgb=0xeeeeee
    [0x00a11012, 0x0043340e], // debugname=upass_floor overlay=true occlude=true rgb=0x654d0b
    [0x00000000, 0x0036302a], // debugname=stone_texture overlay=true occlude=true rgb=0x000000 texture=
    [0x0150004a, 0x0094a5b7], // debugname=ice_overlay_blue overlay=true occlude=true rgb=0xc9ddf7
    [0x0000001a, 0x00373232], // debugname=road_bridge overlay=true occlude=true rgb=0x505050
    [0x00000000, 0x003b1c0c], // debugname=woodenfloor_bridge overlay=true occlude=true rgb=0x000000 texture=
    [0x0080f013, 0x00613a0c], // debugname=mud5_overlay overlay=true occlude=true rgb=0x664411
    [0x00000000, 0x00100f0f], // debugname=black overlay=true occlude=true rgb=0x000000
    [0x03106027, 0x0046617d], // debugname=lightblue overlay=true occlude=true rgb=0x557799
    [0x00000000, 0x0079a0d7], // debugname=water_fountain overlay=true occlude=true rgb=0x000000 texture=
    [0x03808427, 0x003b367d], // debugname=bluefloor2 overlay=true occlude=true rgb=0x4749a3
    [0x03107420, 0x00315c71], // debugname=waterfallblue overlay=true occlude=true rgb=0x3f6181
    [0xff21542a, 0x00503000], // debugname=invisible overlay=true occlude=false rgb=0xff00ff
    [0xff21542a, 0x00503000], // debugname=invisible_occ overlay=true occlude=true rgb=0xff00ff
    [0x0000001a, 0x004e4746], // debugname=road_no_occlude overlay=true occlude=false rgb=0x505050
    [0x00000000, 0x003b1c0c], // debugname=woodenfloor_no_occlude overlay=true occlude=false rgb=0x000000 texture=
    [0x00000000, 0x00282111], // debugname=oldbrick_no_occlude overlay=true occlude=false rgb=0x000000 texture=
    [0x00000000, 0x00595650], // debugname=brick_no_occlude overlay=true occlude=false rgb=0x000000 texture=
    [0x01611c14, 0x0037760f], // debugname=grassland overlay=false occlude=true rgb=0x35720a
    [0x01011413, 0x004f640c], // debugname=muddygrass overlay=false occlude=true rgb=0x58680b
    [0x00c11c15, 0x0076750f], // debugname=vmuddygrass overlay=false occlude=true rgb=0x78680b
    [0x0141181f, 0x0059a315], // debugname=lightgrass overlay=false occlude=true rgb=0x6cac10
    [0x0110ac21, 0x00777d36], // debugname=sandygrass overlay=false occlude=true rgb=0x819531
    [0x00d10c0f, 0x00474109], // debugname=swamp overlay=false occlude=true rgb=0x55520a
    [0x0250e011, 0x000a3124], // debugname=swamp2 overlay=false occlude=true rgb=0x125841
    [0x00000027, 0x005c5353], // debugname=lightrock overlay=false occlude=true rgb=0x767676
    [0x00000019, 0x00352f2f], // debugname=darkrock overlay=false occlude=true rgb=0x4d4d4d
    [0x0000000f, 0x003c3636], // debugname=verydarkrock overlay=false occlude=true rgb=0x2e2e2e
    [0x0150004f, 0x00b0a6a6], // debugname=ice overlay=false occlude=false rgb=0xeeeeee
    [0x01500049, 0x009a9da6], // debugname=blueice overlay=false occlude=true rgb=0xd1d6e7
    [0x01500049, 0x00acb6af], // debugname=greenice overlay=false occlude=true rgb=0xd1e7d6
    [0x00b0a427, 0x009b9a43], // debugname=desert1 overlay=false occlude=true rgb=0xb19a3d
    [0x00b0a436, 0x00b5ae6f], // debugname=desert2 overlay=false occlude=true rgb=0xd0c074
    [0x0090ec0c, 0x00453715], // debugname=mud1 overlay=false occlude=true rgb=0x3d2b0b
    [0x0090b415, 0x003e2a13], // debugname=mud2 overlay=false occlude=true rgb=0x644e1e
    [0x00a11012, 0x005d4e0b], // debugname=mud3 overlay=false occlude=true rgb=0x654d0b
    [0x00715411, 0x00673104], // debugname=mud4 overlay=false occlude=true rgb=0x663300
    [0x0080f013, 0x0052320a], // debugname=mud5 overlay=false occlude=false rgb=0x664411
    [0x00b09435, 0x00c0be57], // debugname=sand overlay=false occlude=true rgb=0xcbba76
    [0x0090b415, 0x003c2c1a], // debugname=mud2_skew overlay=false occlude=false rgb=0x644e1e
    [0x00a11012, 0x00543b12], // debugname=mud3_skew overlay=false occlude=false rgb=0x654d0b
    [0x00715411, 0x005b2b03], // debugname=mud4_skew overlay=false occlude=false rgb=0x663300
    [0x00000001, 0x00060404], // debugname=black_rock overlay=false occlude=false rgb=0x030303
    [0x03106027, 0x00425675], // debugname=dullblue overlay=false occlude=true rgb=0x557799
    [0xffd06027, 0x006b3e3b], // debugname=purple_pink overlay=false occlude=true rgb=0x995566
    [0x03106027, 0x003d5e6d], // debugname=lightblue_underlay overlay=false occlude=true rgb=0x557799
    [0x00b0a82d, 0x00aa7e36], // debugname=desert_shadow overlay=true occlude=true rgb=0xc4ac4e
    [0x0080782f, 0x008a724d], // debugname=duel_arena overlay=true occlude=true rgb=0xb79767
    [0x0080283c, 0x00ab9382], // debugname=duelarena overlay=false occlude=true rgb=0xd9bb93
    [0x00b06826, 0x007d7246], // debugname=hive overlay=true occlude=true rgb=0x97874f
    [0x0080a41c, 0x0083612a], // debugname=agility overlay=true occlude=true rgb=0x7d5b2b
    [0x00909012, 0x0043311c], // debugname=brownmud overlay=true occlude=true rgb=0x504020
    [0x0090301a, 0x00514639], // debugname=mountain_overlay overlay=true occlude=true rgb=0x5c5444
    [0x00903014, 0x003a342a], // debugname=mountain_dark_overlay overlay=true occlude=true rgb=0x464034
    [0x00000000, 0x007d693b], // debugname=elfbrick overlay=true occlude=true rgb=0x000000 texture=
    [0x01203c0f, 0x00161912], // debugname=elf_wastelands overlay=true occlude=true rgb=0x303525
    [0x00015407, 0x00440601], // debugname=dark_red overlay=true occlude=true rgb=0x2d0000
    [0x0390601d, 0x0042435d], // debugname=grey_blue overlay=true occlude=true rgb=0x423f73
    [0x00a04417, 0x004a4434], // debugname=viking_town_overlay overlay=true occlude=true rgb=0x544d37
    [0x0090b814, 0x00342b15], // debugname=viking_mud_overlay overlay=true occlude=true rgb=0x5e461c
    [0x00903c0d, 0x00201f1c], // debugname=viking_cave_overlay overlay=true occlude=true rgb=0x2e2920
    [0x00909012, 0x00342d15], // debugname=legendssword_cave overlay=true occlude=true rgb=0x504020
    [0x0090301a, 0x00474440], // debugname=mountain overlay=false occlude=true rgb=0x5c5444
    [0x01906416, 0x002c3828], // debugname=darkgrass overlay=false occlude=true rgb=0x38562f
    [0x00903014, 0x00494742], // debugname=mountain_dark overlay=false occlude=true rgb=0x464034
    [0x03108c23, 0x002c4966], // debugname=grey_blue_underlay overlay=false occlude=true rgb=0x3e6995
    [0x00a0c40f, 0x004a390f], // debugname=autumnal overlay=false occlude=true rgb=0x4b3e14
    [0x00a04419, 0x005f5444], // debugname=viking_town overlay=false occlude=true rgb=0x5c543c
    [0x00a0440d, 0x00403d2d], // debugname=viking_town_dark overlay=false occlude=true rgb=0x2f2b1f
    [0x01c0a018, 0x002d682e], // debugname=jungle_green overlay=false occlude=true rgb=0x276d27
    [0x0150dc13, 0x0031551b], // debugname=jungle_dark_green overlay=false occlude=true rgb=0x396215
    [0x00a0c011, 0x00342c0b], // debugname=mm_town_overlay overlay=true occlude=true rgb=0x544217
    [0x01203c0f, 0x0037402d], // debugname=slayer_tower overlay=true occlude=true rgb=0x303525
    [0x02605c07, 0x00030706], // debugname=morytania_dark_green overlay=false occlude=true rgb=0x111e1a
    [0x02c08437, 0x0080a3a9], // debugname=dwarf_glacial_water overlay=true occlude=true rgb=0x83c3ca
    [0x00000022, 0x00695f5e], // debugname=dwarf_mines_overlay overlay=false occlude=true rgb=0x666666
    [0x0090581a, 0x00514839], // debugname=elf_light_temple overlay=true occlude=true rgb=0x66593b
    [0x01903815, 0x00253a21], // debugname=ahoy_town overlay=true occlude=true rgb=0x3a4b35
    [0x0090cc0d, 0x00231c0a], // debugname=mdaugher_mud overlay=true occlude=true rgb=0x403010
    [0x0150044b, 0x00b8bcc0], // debugname=mdaugher_water overlay=true occlude=true rgb=0xc9ddf9
    [0x00e05c0e, 0x003d3c2b], // debugname=moytania_barrow_crypt overlay=true occlude=true rgb=0x383820
    [0x00000022, 0x00584f4f], // debugname=dwarf_mines overlay=false occlude=true rgb=0x666666
    [0x00000011, 0x003c3636], // debugname=dwarf_mines_dark overlay=false occlude=true rgb=0x333333
    [0x0250080e, 0x002d3331], // debugname=dwarf_city overlay=false occlude=true rgb=0x2b2e2d
    [0x01f0802f, 0x004bae5f], // debugname=morytania_ectoplasm_glow overlay=false occlude=true rgb=0x64bb75
    [0x01609812, 0x003e611f], // debugname=morytania_barrow_downs overlay=false occlude=true rgb=0x33501e
    [0xff60e816, 0x00651a15], // debugname=morytania_barrow_crypt_purple overlay=false occlude=true rgb=0x71155c
    [0x0000001a, 0x00474040], // debugname=dwarf_keldagrim overlay=true occlude=false rgb=0x4f4f4f
    [0x0000b819, 0x007a2b27], // debugname=dwarf_red overlay=false occlude=true rgb=0x752222
    [0x00a04419, 0x001d1c15], // debugname=null overlay=true occlude=true rgb=0x5c543c
    [0x00a0440d, 0x00272723], // debugname=null overlay=true occlude=true rgb=0x2f2b1f
    [0x00208c16, 0x0043221c], // debugname=abyssal_ground overlay=false occlude=true rgb=0x603028
    [0x00015408, 0x00400c01], // debugname=abyssal_ground_dark overlay=false occlude=true rgb=0x300000
    [0x00a03c38, 0x00908866], // debugname=falador_white_overlay overlay=true occlude=true rgb=0xb8b098
    [0x00a03c38, 0x009a988b], // debugname=falador_white overlay=false occlude=true rgb=0xb8b098
    [0x00a02c32, 0x00817c73], // debugname=falador_white_darker overlay=false occlude=true rgb=0xa59e89
    [0x00a14419, 0x00947a06], // debugname=desert_dark overlay=false occlude=true rgb=0x946b03
    [0x00e01414, 0x003e3e37], // debugname=dwarf_cavewall_floor overlay=true occlude=true rgb=0x404038
    [0x0200482f, 0x006b977d], // debugname=dagganoth_cave_water overlay=true occlude=true rgb=0x77a785
    [0x00c06821, 0x00665d49], // debugname=sand_rock_underlay overlay=false occlude=true rgb=0x827944
    [0x02807836, 0x005faaa7], // debugname=elid_underground_water overlay=true occlude=true rgb=0x82c4b8
    [0x00e08c09, 0x00151609], // debugname=burgh_village overlay=true occlude=true rgb=0x272710
    [0x00903010, 0x00211c16], // debugname=road_mid_grey overlay=true occlude=true rgb=0x373229
    [0x01503810, 0x003d4733], // debugname=dagannoth overlay=true occlude=true rgb=0x303828
    [0x03800816, 0x00524a49], // debugname=null overlay=true occlude=false rgb=0x404044
    [0xff21542a, 0x00503000], // debugname=null overlay=true occlude=false rgb=0xff00ff
    [0xff21542a, 0x00503000], // debugname=null overlay=true occlude=false rgb=0xff00ff
    [0x00a04c1f, 0x00584632], // debugname=falador_outside overlay=true occlude=true rgb=0x746949
    [0x0060a42c, 0x00886a3a], // debugname=elid_underground overlay=false occlude=true rgb=0xc08048
    [0x00000000, 0x00060404] // debugname=mage_black_occlude overlay=false occlude=true rgb=0x000000
];

const SEGMENTS = ['underlay', 'overlay', 'loc', 'obj', 'npc', 'multi', 'free'] as const;
const CSV_FILES = ['maps/multiway.csv', 'maps/free2play.csv', 'maps/ignore.csv'];
const STATIC_FILES = [
    'maps/labels.txt',
    'fonts/b12_full.png',
    'fonts/meta/b12_full.opt',
    'sprites/mapscene.png',
    'sprites/mapfunction.png',
    'sprites/mapdots.png',
    'sprites/meta/mapscene.opt',
    'sprites/meta/mapfunction.opt',
    'sprites/meta/mapdots.opt'
];
const FONTS = ['f11', 'f12', 'f14', 'f17', 'f19', 'f22', 'f26', 'f30'];

type Segment = { parts: (Uint8Array | null)[]; locs: number[]; npcs: number[] };
type Area = Map<number, Uint8Array>;

function readArea(b: Build, file: string, name: string): Area {
    const area: Area = new Map();
    const tile = (level: number, x: number, z: number) => {
        const square = ((x >> 6) << 8) | (z >> 6);
        let bits = area.get(square);
        if (!bits) {
            bits = new Uint8Array(4 * 4096);
            area.set(square, bits);
        }
        return { bits, slot: (level << 12) | ((x & 63) << 6) | (z & 63) };
    };

    const lines = b.readText(file).split(/\r?\n/);
    for (const line of lines) {
        if (line.startsWith('//') || !line.length) {
            continue;
        }

        const parts = line.split(',');
        if (parts.length === 2) {
            const [fromLevel, fromMx, fromMz, fromLx, fromLz] = parts[0].split('_').map(x => parseInt(x));
            const [, toMx, toMz, toLx, toLz] = parts[1].split('_').map(x => parseInt(x));

            if (fromLx % 8 !== 0 || fromLz % 8 !== 0 || toLx % 8 !== 7 || toLz % 8 !== 7 || fromMx > toMx || fromMz > toMz || (fromMx <= toMx && fromMz <= toMz && (fromLx > toLx || fromLz > toLz))) {
                printWarning(`${name} map not aligned to a zone ${line}`);
            }

            const endX = (toMx << 6) + toLx;
            const endZ = (toMz << 6) + toLz;
            for (let x = (fromMx << 6) + fromLx; x <= endX; x++) {
                for (let z = (fromMz << 6) + fromLz; z <= endZ; z++) {
                    const { bits, slot } = tile(fromLevel, x, z);
                    if (bits[slot]) {
                        printWarning(`Overlapping ${name} map ${line}`);
                    }
                    bits[slot] = 1;
                }
            }
        } else {
            const [level, mx, mz, lx, lz] = line.split('_').map(x => parseInt(x));
            for (let i = 0; i < 8; i++) {
                for (let j = 0; j < 8; j++) {
                    const { bits, slot } = tile(level, (mx << 6) + lx + i, (mz << 6) + lz + j);
                    bits[slot] = 1;
                }
            }
        }
    }

    return area;
}

function grid(fill: number): Int32Array {
    return new Int32Array(4 * 4096).fill(fill);
}

function encodeSegment(maps: BlobStore, mx: number, mz: number, multi: Area, free: Area): Segment {
    const xz = `${mx}_${mz}`;
    const parts: (Uint8Array | null)[] = new Array(SEGMENTS.length).fill(null);
    const locs = new Set<number>();
    const npcs = new Set<number>();
    const at = (level: number, x: number, z: number) => (level << 12) | (x << 6) | z;

    const level = mx == 33 && mz >= 71 && mz <= 73 ? 1 : 0;

    const flags = grid(0);
    const overlayIds = grid(-1);
    const overlayShape = grid(0);
    const overlayRotation = grid(0);
    const underlayIds = grid(-1);

    const land = new Packet(maps.get(`m${xz}`)!);
    for (let l = 0; l < 4; l++) {
        for (let x = 0; x < 64; x++) {
            for (let z = 0; z < 64; z++) {
                const i = at(l, x, z);
                while (true) {
                    const opcode = land.g1();
                    if (opcode === 0) {
                        break;
                    } else if (opcode === 1) {
                        land.g1();
                        break;
                    }

                    if (opcode <= 49) {
                        overlayIds[i] = land.g1();
                        overlayShape[i] = (opcode - 2) / 4;
                        overlayRotation[i] = (opcode - 2) & 0x3;
                    } else if (opcode <= 81) {
                        flags[i] = opcode - 49;
                    } else {
                        underlayIds[i] = opcode - 81;
                    }
                }
            }
        }
    }

    const overlay = new Uint8Array(2 + 8192);
    const underlay = new Uint8Array(2 + 4096);
    overlay[0] = underlay[0] = mx;
    overlay[1] = underlay[1] = mz;
    let op = 2;
    let up = 2;
    for (let x = 0; x < 64; x++) {
        for (let z = 0; z < 64; z++) {
            const actual = at(((flags[at(1, x, z)] & 0x2) === 2 ? 1 : 0) + level, x, z);
            if (overlayIds[actual] !== -1) {
                overlay[op++] = overlayIds[actual];
                overlay[op++] = overlayRotation[actual] + (overlayShape[actual] << 2);
            } else {
                overlay[op++] = 0;
            }
            underlay[up++] = underlayIds[actual] !== -1 ? underlayIds[actual] : 0;
        }
    }
    parts[0] = underlay.subarray(0, up);
    parts[1] = overlay.subarray(0, op);

    const locData = maps.get(`l${xz}`);
    if (!locData) {
        return { parts, locs: [], npcs: [] };
    }

    const walls = grid(-1);
    const mapscenes = grid(-1);
    const mapfunctions = grid(-1);
    const locBuf = new Packet(locData);
    let locId = -1;
    let locIdOffset = locBuf.gsmarts();
    while (locIdOffset !== 0) {
        locId += locIdOffset;
        locs.add(locId);

        let coord = 0;
        let coordOffset = locBuf.gsmarts();
        while (coordOffset !== 0) {
            coord += coordOffset - 1;
            const z = coord & 0x3f;
            const x = (coord >> 6) & 0x3f;
            const l = (coord >> 12) & 0x3;

            const info = locBuf.g1();
            coordOffset = locBuf.gsmarts();

            const bridged = (l === 1 ? flags[at(l, x, z)] & 0x2 : flags[at(1, x, z)] & 0x2) === 2;
            const actualLevel = bridged ? l - 1 : l;
            if (actualLevel < 0) {
                continue;
            }

            const type = LocType.get(locId);
            const shape = info >> 2;
            const angle = info & 0x3;

            if (type.mapscene === 22) {
                continue;
            }

            const i = at(actualLevel, x, z);
            if (walls[i] === -1) {
                if (shape == LocShape.WALL_STRAIGHT) {
                    walls[i] = 1 + angle + (type.active ? 4 : 0);
                } else if (shape === LocShape.WALL_L) {
                    walls[i] = 9 + angle + (type.active ? 4 : 0);
                } else if (shape === LocShape.WALLDECOR_STRAIGHT_NOOFFSET) {
                    walls[i] = 17 + angle + (type.active ? 4 : 0);
                } else if (shape === LocShape.WALL_DIAGONAL) {
                    walls[i] = 25 + (angle % 2) + (type.active ? 2 : 0);
                }
            }

            if (type.mapscene !== -1) {
                mapscenes[i] = type.mapscene;
            }

            if (type.mapfunction !== -1) {
                mapfunctions[i] = type.mapfunction;
            }
        }
        locIdOffset = locBuf.gsmarts();
    }

    const loc = Packet.alloc(2);
    loc.p1(mx);
    loc.p1(mz);
    for (let x = 0; x < 64; x++) {
        for (let z = 0; z < 64; z++) {
            const i = at(level, x, z);
            if (walls[i] !== -1) {
                loc.p1(walls[i]);
            }
            if (mapscenes[i] !== -1) {
                loc.p1(29 + mapscenes[i]);
            }
            if (mapfunctions[i] !== -1) {
                loc.p1(160 + mapfunctions[i]);
            }
            loc.p1(0);
        }
    }
    parts[2] = loc.data.slice(0, loc.pos);
    loc.release();

    const presence = (data: Uint8Array | null, stride: number, keep: (id: number) => boolean): Uint8Array | null => {
        if (!data || data.length === 0) {
            return null;
        }

        const tiles = new Uint8Array(4 * 4096);
        const buf = new Packet(data);
        while (buf.available > 0) {
            const pos = buf.g2() & 0x3fff;
            const count = buf.g1();
            for (let j = 0; j < count; j++) {
                const id = buf.g2();
                buf.pos += stride;
                if (keep(id)) {
                    tiles[pos] = 1;
                }
            }
        }

        const out = new Uint8Array(2 + 4096);
        out[0] = mx;
        out[1] = mz;
        out.set(tiles.subarray(level << 12, (level << 12) + 4096), 2);
        return out;
    };

    parts[3] = presence(maps.get(`o${xz}`), 1, () => true);
    parts[4] = presence(maps.get(`n${xz}`), 0, id => {
        npcs.add(id);
        return NpcType.get(id).minimap;
    });

    const square = (mx << 8) | mz;
    for (const [index, area] of [
        [5, multi],
        [6, free]
    ] as [number, Area][]) {
        const bits = area.get(square);
        if (bits && bits.some(x => x !== 0)) {
            const out = new Uint8Array(2 + 4096);
            out[0] = mx;
            out[1] = mz;
            out.set(bits.subarray(0, 4096), 2);
            parts[index] = out;
        }
    }

    return { parts, locs: Array.from(locs), npcs: Array.from(npcs) };
}

function writeSegment(seg: Segment): Uint8Array {
    const out = new BinWriter(16384);
    for (const part of seg.parts) {
        out.bytes(part);
    }
    out.u32(seg.locs.length);
    for (const id of seg.locs) {
        out.u32(id);
    }
    out.u32(seg.npcs.length);
    for (const id of seg.npcs) {
        out.u32(id);
    }
    return out.done();
}

function readSegment(data: Uint8Array): Segment {
    const r = new BinReader(data);
    const parts: (Uint8Array | null)[] = [];
    for (let i = 0; i < SEGMENTS.length; i++) {
        parts.push(r.bytes());
    }
    const locs: number[] = new Array(r.u32());
    for (let i = 0; i < locs.length; i++) {
        locs[i] = r.u32();
    }
    const npcs: number[] = new Array(r.u32());
    for (let i = 0; i < npcs.length; i++) {
        npcs[i] = r.u32();
    }
    return { parts, locs, npcs };
}

function attrs(b: Build): { loc: Int32Array; npc: Uint8Array } {
    LocType.load(b.out);
    NpcType.load(b.out);

    const loc = new Int32Array(LocType.count);
    for (let id = 0; id < LocType.count; id++) {
        const type = LocType.get(id);
        loc[id] = ((type.mapscene & 0xffff) << 16) | ((type.mapfunction & 0x7fff) << 1) | (type.active ? 1 : 0);
    }

    const npc = new Uint8Array(NpcType.count);
    for (let id = 0; id < NpcType.count; id++) {
        npc[id] = NpcType.get(id).minimap ? 1 : 0;
    }

    return { loc, npc };
}

export async function packWorldmap(b: Build, maps: BlobStore, dirtyMaps: Set<string>): Promise<void> {
    const pack = b.pack('map');
    const all = b.isFull('maps') || b.fresh || b.isChanged('pack/map.pack') || CSV_FILES.some(file => b.isChanged(file));
    const typesChanged = b.outputs.has('loc') || b.outputs.has('npc') || !b.store.has('wmattr/loc');

    const dirty = new Set(dirtyMaps);
    let loaded = false;
    if (typesChanged) {
        const next = attrs(b);
        loaded = true;
        const prevLoc = b.store.get('wmattr/loc');
        const prevNpc = b.store.get('wmattr/npc');
        const changedLocs = new Set<number>();
        const changedNpcs = new Set<number>();
        const oldLoc = prevLoc ? new Int32Array(new Uint8Array(prevLoc).buffer) : new Int32Array(0);
        const oldNpc = prevNpc ?? new Uint8Array(0);
        for (let id = 0; id < Math.max(oldLoc.length, next.loc.length); id++) {
            if (oldLoc[id] !== next.loc[id]) {
                changedLocs.add(id);
            }
        }
        for (let id = 0; id < Math.max(oldNpc.length, next.npc.length); id++) {
            if (oldNpc[id] !== next.npc[id]) {
                changedNpcs.add(id);
            }
        }

        if (changedLocs.size || changedNpcs.size) {
            for (const key of b.store.keys('wm/')) {
                const seg = readSegment(b.store.get(key)!);
                if (seg.locs.some(id => changedLocs.has(id)) || seg.npcs.some(id => changedNpcs.has(id))) {
                    dirty.add(key.substring(3));
                }
            }
        }

        b.store.put('wmattr/loc', new Uint8Array(next.loc.buffer.slice(0)));
        b.store.put('wmattr/npc', next.npc);
    }

    const staticChanged = STATIC_FILES.some(file => b.isChanged(file)) || FONTS.some(font => b.isChanged(`fonts/${font}.fm`)) || b.outputs.has('flo');
    if (!all && dirty.size === 0 && !staticChanged && !b.outputMissing('mapview/worldmap.jag')) {
        return;
    }

    const multi = readArea(b, 'maps/multiway.csv', 'multiway');
    const free = readArea(b, 'maps/free2play.csv', 'free');
    const ignore = readArea(b, 'maps/ignore.csv', 'ignore');

    if (!loaded) {
        LocType.load(b.out);
        NpcType.load(b.out);
    }

    const streams = SEGMENTS.map(() => [] as Uint8Array[]);
    for (let mapId = 0; mapId < pack.max; mapId++) {
        const mapName = pack.getById(mapId);
        if (!mapName.startsWith('m') || !maps.has(mapName)) {
            continue;
        }

        const xz = mapName.substring(1);
        const [mx, mz] = xz.split('_').map(x => parseInt(x));
        const ignored = ignore.get((mx << 8) | mz);
        if (ignored && ignored[0]) {
            continue;
        }

        let seg: Segment;
        const cached = b.store.get(`wm/${xz}`);
        if (!all && cached && !dirty.has(xz)) {
            seg = readSegment(cached);
        } else {
            seg = encodeSegment(maps, mx, mz, multi, free);
            const data = writeSegment(seg);
            if (!sameBytes(cached, data)) {
                b.store.put(`wm/${xz}`, data);
            }
        }

        for (let i = 0; i < SEGMENTS.length; i++) {
            const part = seg.parts[i];
            if (part) {
                streams[i].push(part);
            }
        }
    }

    FloType.load(b.out);
    const floorcol = Buffer.allocUnsafe(2 + FloType.configs.length * 8);
    floorcol.writeUInt16BE(FloType.configs.length & 0xffff, 0);
    for (let i = 0; i < FloType.configs.length; i++) {
        floorcol.writeInt32BE(refColors[i][0] | 0, 2 + i * 8);
        floorcol.writeInt32BE(refColors[i][1] | 0, 6 + i * 8);
    }

    const labelsSrc = b
        .readText('maps/labels.txt')
        .split(/\r?\n/)
        .filter(x => x.startsWith('='))
        .map(x => x.substring(1).split(','));
    const labels = Packet.alloc(3);
    labels.p2(labelsSrc.length);
    for (const [text, x, z, type] of labelsSrc) {
        labels.pjstr(text);
        labels.p2(parseInt(x));
        labels.p2(parseInt(z));
        labels.p1(parseInt(type));
    }

    const entries: [string, Uint8Array | Awaited<ReturnType<typeof image>>][] = [];
    for (let i = 0; i < SEGMENTS.length; i++) {
        entries.push([`${SEGMENTS[i]}.dat`, Buffer.concat(streams[i])]);
    }
    entries.push(['floorcol.dat', floorcol]);
    entries.push(['mapscene.dat', await image(b, 'sprites', 'mapscene')]);
    entries.push(['mapfunction.dat', await image(b, 'sprites', 'mapfunction')]);
    entries.push(['b12_full.dat', await image(b, 'fonts', 'b12_full')]);
    for (const font of FONTS) {
        entries.push([`${font}.dat`, b.readBytes(`fonts/${font}.fm`)]);
    }
    entries.push(['mapdots.dat', await image(b, 'sprites', 'mapdots')]);

    const jag = spriteJag(entries, false, b, 'worldmap', [{ name: 'labels.dat', data: labels.data.slice(0, labels.pos) }]);
    labels.release();
    b.writeOutput('mapview/worldmap.jag', jag, 'worldmap');
}
