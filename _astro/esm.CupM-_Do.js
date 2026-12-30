var ms=`
precision highp float;
in vec3 position;
void main() {
    gl_Position = vec4(position, 1.0);
}
`,mo=`
precision highp float;
attribute vec3 position;
void main() {
    gl_Position = vec4(position, 1.0);
}
`,Ci=`
precision highp float;
uniform vec2 offset;
uniform vec2 resolution;
uniform sampler2D src;
out vec4 outColor;
void main() {
    vec2 uv = (gl_FragCoord.xy - offset) / resolution;
    if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) {
        discard;
    }
    outColor = texture(src, uv);
}
`,W=`precision highp float;
uniform vec2 resolution;
uniform vec2 offset;
uniform float time;
uniform bool autoCrop;
uniform sampler2D src;
out vec4 outColor;
`,L=`vec4 readTex(sampler2D tex, vec2 uv) {
    if (autoCrop && (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.)) {
        return vec4(0);
    }
    return texture(tex, uv);
}`,ai={none:Ci,uvGradient:`
    ${W}
    ${L}

    void main() {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        outColor = vec4(uv, sin(time) * .5 + .5, 1);

        vec4 img = readTex(src, uv);
        outColor *= smoothstep(0., 1., img.a);
    }
    `,rainbow:`
    ${W}
    ${L}

    vec3 hsv2rgb(vec3 c) {
        vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
        vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
        return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
    }

    vec3 rgb2hsv(vec3 c) {
        vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
        vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
        vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));

        float d = q.x - min(q.w, q.y);
        float e = 1.0e-10;
        return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
    }

    vec3 hueShift(vec3 rgb, float t) {
        vec3 hsv = rgb2hsv(rgb);
        hsv.x = fract(hsv.x + t);
        return hsv2rgb(hsv);
    }

    void main() {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        vec2 uv2 = uv;
        uv2.x *= resolution.x / resolution.y;

        float x = (uv2.x - uv2.y) - fract(time);

        vec4 img = readTex(src, uv);
        float gray = length(img.rgb);

        img.rgb = vec3(hueShift(vec3(1,0,0), x) * gray);

        outColor = img;
    }
    `,glitch:`
    ${W}
    ${L}

    float nn(float y, float t) {
        float n = (
            sin(y * .07 + t * 8. + sin(y * .5 + t * 10.)) +
            sin(y * .7 + t * 2. + sin(y * .3 + t * 8.)) * .7 +
            sin(y * 1.1 + t * 2.8) * .4
        );

        n += sin(y * 124. + t * 100.7) * sin(y * 877. - t * 38.8) * .3;

        return n;
    }

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        vec4 color = readTex(src, uv);

        float t = mod(time, 3.14 * 10.);

        // Seed value
        float v = fract(sin(t * 2.) * 700.);

        if (abs(nn(uv.y, t)) < 1.2) {
            v *= 0.01;
        }

        // Prepare for chromatic Abbreveation
        vec2 focus = vec2(0.5);
        float d = v * 0.6;
        vec2 ruv = focus + (uv - focus) * (1. - d);
        vec2 guv = focus + (uv - focus) * (1. - 2. * d);
        vec2 buv = focus + (uv - focus) * (1. - 3. * d);

        // Random Glitch
        if (v > 0.1) {
            // Randomize y
            float y = floor(uv.y * 13. * sin(35. * t)) + 1.;
            if (sin(36. * y * v) > 0.9) {
                ruv.x = uv.x + sin(76. * y) * 0.1;
                guv.x = uv.x + sin(34. * y) * 0.1;
                buv.x = uv.x + sin(59. * y) * 0.1;
            }

            // RGB Shift
            v = pow(v * 1.5, 2.) * 0.15;
            color.rgb *= 0.3;
            color.r += readTex(src, vec2(uv.x + sin(t * 123.45) * v, uv.y)).r;
            color.g += readTex(src, vec2(uv.x + sin(t * 157.67) * v, uv.y)).g;
            color.b += readTex(src, vec2(uv.x + sin(t * 143.67) * v, uv.y)).b;
        }

        // Compose Chromatic Abbreveation
        if (abs(nn(uv.y, t)) > 1.1) {
            color.r = color.r * 0.5 + color.r * texture(src, ruv).r;
            color.g = color.g * 0.5 + color.g * texture(src, guv).g;
            color.b = color.b * 0.5 + color.b * texture(src, buv).b;
            color *= 2.;
        }

        outColor = color;
        outColor.a = smoothstep(0.0, 0.8, max(color.r, max(color.g, color.b)));
    }
    `,pixelate:`
    ${W}
    ${L}

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;

        float b = sin(time * 2.) * 32. + 48.;
        uv = floor(uv * b) / b;
        outColor = readTex(src, uv);
    }
    `,rgbGlitch:`
    ${W}
    ${L}

    float random(vec2 st) {
        return fract(sin(dot(st, vec2(948.,824.))) * 30284.);
    }

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        vec2 uvr = uv, uvg = uv, uvb = uv;

        float tt = mod(time, 17.);

        if (fract(tt * 0.73) > .8 || fract(tt * 0.91) > .8) {
            float t = floor(tt * 11.);

            float n = random(vec2(t, floor(uv.y * 17.7)));
            if (n > .7) {
                uvr.x += random(vec2(t, 1.)) * .1 - 0.05;
                uvg.x += random(vec2(t, 2.)) * .1 - 0.05;
                uvb.x += random(vec2(t, 3.)) * .1 - 0.05;
            }

            float ny = random(vec2(t * 17. + floor(uv * 19.7)));
            if (ny > .7) {
                uvr.x += random(vec2(t, 4.)) * .1 - 0.05;
                uvg.x += random(vec2(t, 5.)) * .1 - 0.05;
                uvb.x += random(vec2(t, 6.)) * .1 - 0.05;
            }
        }

        vec4 cr = readTex(src, uvr);
        vec4 cg = readTex(src, uvg);
        vec4 cb = readTex(src, uvb);

        outColor = vec4(
            cr.r,
            cg.g,
            cb.b,
            step(.1, cr.a + cg.a + cb.a)
        );
    }
    `,rgbShift:`
    ${W}
    ${L}

    float nn(float y, float t) {
        float n = (
            sin(y * .07 + t * 8. + sin(y * .5 + t * 10.)) +
            sin(y * .7 + t * 2. + sin(y * .3 + t * 8.)) * .7 +
            sin(y * 1.1 + t * 2.8) * .4
        );

        n += sin(y * 124. + t * 100.7) * sin(y * 877. - t * 38.8) * .3;

        return n;
    }

    float step2(float t, vec2 uv) {
        return step(t, uv.x) * step(t, uv.y);
    }

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        vec2 uvr = uv, uvg = uv, uvb = uv;

        float t = mod(time, 30.);

        float amp = 10. / resolution.x;

        if (abs(nn(uv.y, t)) > 1.) {
            uvr.x += nn(uv.y, t) * amp;
            uvg.x += nn(uv.y, t + 10.) * amp;
            uvb.x += nn(uv.y, t + 20.) * amp;
        }

        vec4 cr = readTex(src, uvr);
        vec4 cg = readTex(src, uvg);
        vec4 cb = readTex(src, uvb);

        outColor = vec4(
            cr.r,
            cg.g,
            cb.b,
            smoothstep(.0, 1., cr.a + cg.a + cb.a)
        );
    }
    `,halftone:`
    // Halftone Effect by zoidberg
    // https://www.interactiveshaderformat.com/sketches/234

    ${W}
    ${L}

    // TODO: uniform
    #define gridSize 10.0
    #define dotSize 0.7
    #define smoothing 0.15
    #define speed 1.0

    #define IMG_PIXEL(x, y) readTex(x, (y - offset) / resolution);

    vec4 gridRot = vec4(15.0, 45.0, 75.0, 0.0);

    // during calculation we find the closest dot to a frag, determine its size, and then determine the size of the four dots above/below/right/left of it. this array of offsets move "one left", "one up", "one right", and "one down"...
    vec2 originOffsets[4];

    void main() {
        vec2 fragCoord = gl_FragCoord.xy - offset;

        // a halftone is an overlapping series of grids of dots
        // each grid of dots is rotated by a different amount
        // the size of the dots determines the colors. the shape of the dot should never change (always be a dot with regular edges)
        originOffsets[0] = vec2(-1.0, 0.0);
        originOffsets[1] = vec2(0.0, 1.0);
        originOffsets[2] = vec2(1.0, 0.0);
        originOffsets[3] = vec2(0.0, -1.0);

        vec3 rgbAmounts = vec3(0.0);

        // for each of the channels (i) of RGB...
        for (float i=0.0; i<3.0; ++i) {
            // figure out the rotation of the grid in radians
            float rotRad = radians(gridRot[int(i)]);

            // the grids are rotated counter-clockwise- to find the nearest dot, take the fragment pixel loc,
            // rotate it clockwise, and split by the grid to find the center of the dot. then rotate this
            // coord counter-clockwise to yield the location of the center of the dot in pixel coords local to the render space
            mat2 ccTrans = mat2(vec2(cos(rotRad), sin(rotRad)), vec2(-1.0*sin(rotRad), cos(rotRad)));
            mat2 cTrans = mat2(vec2(cos(rotRad), -1.0*sin(rotRad)), vec2(sin(rotRad), cos(rotRad)));

            // find the location of the frag in the grid (prior to rotating it)
            vec2 gridFragLoc = cTrans * fragCoord.xy;

            // find the center of the dot closest to the frag- there's no "round" in GLSL 1.2, so do a "floor" to find the dot to the bottom-left of the frag, then figure out if the frag would be in the top and right halves of that square to find the closest dot to the frag
            vec2 gridOriginLoc = vec2(floor(gridFragLoc.x/gridSize), floor(gridFragLoc.y/gridSize));

            vec2 tmpGridCoords = gridFragLoc/vec2(gridSize);
            bool fragAtTopOfGrid = ((tmpGridCoords.y-floor(tmpGridCoords.y)) > (gridSize/2.0)) ? true : false;
            bool fragAtRightOfGrid = ((tmpGridCoords.x-floor(tmpGridCoords.x)) > (gridSize/2.0)) ? true : false;
            if (fragAtTopOfGrid)
                gridOriginLoc.y = gridOriginLoc.y + 1.0;
            if (fragAtRightOfGrid)
                gridOriginLoc.x = gridOriginLoc.x + 1.0;

            // ...at this point, "gridOriginLoc" contains the grid coords of the nearest dot to the fragment being rendered
            // convert the location of the center of the dot from grid coords to pixel coords
            vec2 gridDotLoc = vec2(gridOriginLoc.x*gridSize, gridOriginLoc.y*gridSize) + vec2(gridSize/2.0);

            // rotate the pixel coords of the center of the dot so they become relative to the rendering space
            vec2 renderDotLoc = ccTrans * gridDotLoc;

            // get the color of the pixel of the input image under this dot (the color will ultimately determine the size of the dot)
            vec4 renderDotImageColorRGB = IMG_PIXEL(src, renderDotLoc + offset);

            // the amount of this channel is taken from the same channel of the color of the pixel of the input image under this halftone dot
            float imageChannelAmount = renderDotImageColorRGB[int(i)];

            // the size of the dot is determined by the value of the channel
            float dotRadius = imageChannelAmount * (gridSize * dotSize);
            float fragDistanceToDotCenter = distance(fragCoord.xy, renderDotLoc);
            if (fragDistanceToDotCenter < dotRadius) {
                rgbAmounts[int(i)] += smoothstep(dotRadius, dotRadius-(dotRadius*smoothing), fragDistanceToDotCenter);
            }

            // calcluate the size of the dots abov/below/to the left/right to see if they're overlapping
            for (float j=0.0; j<4.0; ++j) {
                gridDotLoc = vec2((gridOriginLoc.x+originOffsets[int(j)].x)*gridSize, (gridOriginLoc.y+originOffsets[int(j)].y)*gridSize) + vec2(gridSize/2.0);

                renderDotLoc = ccTrans * gridDotLoc;
                renderDotImageColorRGB = IMG_PIXEL(src, renderDotLoc + offset);

                imageChannelAmount = renderDotImageColorRGB[int(i)];
                dotRadius = imageChannelAmount * (gridSize*1.50/2.0);
                fragDistanceToDotCenter = distance(fragCoord.xy, renderDotLoc);
                if (fragDistanceToDotCenter < dotRadius) {
                    rgbAmounts[int(i)] += smoothstep(dotRadius, dotRadius-(dotRadius*smoothing), fragDistanceToDotCenter);
                }
            }
        }

        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        vec4 original = readTex(src, uv);
        float alpha = step(.1, rgbAmounts[0] + rgbAmounts[1] + rgbAmounts[2] + original.a);

        outColor = vec4(rgbAmounts[0], rgbAmounts[1], rgbAmounts[2], alpha);
    }
    `,sinewave:`
    ${W}
    ${L}

    vec4 draw(vec2 uv) {
        vec2 uvr = uv, uvg = uv, uvb = uv;

        float amp = 20. / resolution.x;

        uvr.x += sin(uv.y * 7. + time * 3.) * amp;
        uvg.x += sin(uv.y * 7. + time * 3. + .4) * amp;
        uvb.x += sin(uv.y * 7. + time * 3. + .8) * amp;

        vec4 cr = readTex(src, uvr);
        vec4 cg = readTex(src, uvg);
        vec4 cb = readTex(src, uvb);

        return vec4(
            cr.r,
            cg.g,
            cb.b,
            cr.a + cg.a + cb.a
        );
    }

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;

        // x blur
        vec2 dx = vec2(2, 0) / resolution.x;
        outColor = (draw(uv) * 2. + draw(uv + dx) + draw(uv - dx)) / 4.;
    }
    `,shine:`
    ${W}
    ${L}

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;

        vec2 p = uv * 2. - 1.;
        float a = atan(p.y, p.x);

        vec4 col = readTex(src, uv);
        float gray = length(col.rgb);

        float level = 1. + sin(a * 10. + time * 3.) * 0.2;

        outColor = vec4(1, 1, .5, col.a) * level;
    }
    `,blink:`
    ${W}
    ${L}

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;

        outColor = readTex(src, uv) * (sin(time * 5.) * 0.2 + 0.8);
    }

    `,spring:`
    ${W}
    ${L}

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        uv = (uv - .5) * (1.05 + sin(time * 5.) * 0.05) + .5;
        outColor = readTex(src, uv);
    }
    `,duotone:`
    ${W}
    ${L}

    uniform vec4 color1;
    uniform vec4 color2;
    uniform float speed;

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        vec4 color = readTex(src, uv);

        float gray = dot(color.rgb, vec3(0.2, 0.7, 0.08));
        float t = mod(gray * 2.0 + time * speed, 2.0);

        if (t < 1.) {
            outColor = mix(color1, color2, fract(t));
        } else {
            outColor = mix(color2, color1, fract(t));
        }

        outColor.a *= color.a;
    }
    `,tritone:`
    ${W}
    ${L}

    uniform vec4 color1;
    uniform vec4 color2;
    uniform vec4 color3;
    uniform float speed;

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        vec4 color = readTex(src, uv);

        float gray = dot(color.rgb, vec3(0.2, 0.7, 0.08));
        float t = mod(gray * 3.0 + time * speed, 3.0);

        if (t < 1.) {
            outColor = mix(color1, color2, fract(t));
        } else if (t < 2.) {
            outColor = mix(color2, color3, fract(t));
        } else {
            outColor = mix(color3, color1, fract(t));
        }

        outColor.a *= color.a;
    }
    `,hueShift:`
    ${W}
    ${L}

    uniform float shift;

    vec3 hsv2rgb(vec3 c) {
        vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
        vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
        return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
    }

    vec3 rgb2hsv(vec3 c) {
        vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
        vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
        vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));

        float d = q.x - min(q.w, q.y);
        float e = 1.0e-10;
        return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
    }

    vec3 hueShift(vec3 rgb, float t) {
        vec3 hsv = rgb2hsv(rgb);
        hsv.x = fract(hsv.x + t);
        return hsv2rgb(hsv);
    }

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        vec4 color = readTex(src, uv);
        color.rgb = hueShift(color.rgb, shift);
        outColor = color;
    }
    `,warpTransition:`
    ${W}
    uniform float enterTime;
    uniform float leaveTime;

    ${L}

    #define DURATION 1.0

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;

        float t1 = enterTime / DURATION;
        float t2 = leaveTime / DURATION;
        float t = clamp(min(t1, 1. - t2), 0., 1.);

        if (t == 0.) {
            discard;
        }

        if (t < 1.) {
            uv.x += sin(floor(uv.y * 300.)) * 3. * exp(t * -10.);
        }

        outColor = readTex(src, uv);
    }
    `,slitScanTransition:`
    ${W}
    ${L}

    uniform float enterTime;
    uniform float leaveTime;

    #define DURATION 1.0

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;

        float t1 = enterTime / DURATION;
        float t2 = leaveTime / DURATION;

        // Do not render before enter or after leave
        if (t1 < 0. || 1. < t2) {
            discard;
        }

        if (0. < t2) {
            // Leaving
            float t = 1. - t2;
            uv.y = uv.y < t ? uv.y : t;
        } else if (t1 < 1.) {
            // Entering
            float t = 1. - t1;
            uv.y = uv.y < t ? t : uv.y;
        }

        outColor = readTex(src, uv);
    }
    `,pixelateTransition:`
    ${W}
    ${L}

    uniform float enterTime;
    uniform float leaveTime;

    #define DURATION 1.0

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;

        float t1 = enterTime / DURATION;
        float t2 = leaveTime / DURATION;
        float t = clamp(min(t1, 1. - t2), 0., 1.);

        if (t == 0.) {
            discard;
        } else if (t < 1.) {
            float b = floor(t * 64.);
            uv = (floor(uv * b) + .5) / b;
        }

        outColor = readTex(src, uv);
    }
    `,focusTransition:`
    ${W}
    ${L}

    uniform float intersection;

    void main (void) {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        float t = smoothstep(0., 1., intersection);

        outColor = mix(
            readTex(src, uv + vec2(1. - t, 0)),
            readTex(src, uv + vec2(-(1. - t), 0)),
            0.5
        ) * intersection;
    }
    `,invert:`
    ${W}
    ${L}

    void main() {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        vec4 color = readTex(src, uv);
        outColor = vec4(1.0 - color.rgb, color.a);
    }
    `,grayscale:`
    ${W}
    ${L}

    void main() {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        vec4 color = readTex(src, uv);
        float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
        outColor = vec4(vec3(gray), color.a);
    }
    `,vignette:`
    ${W}
    ${L}

    uniform float intensity;
    uniform float radius;
    uniform float power;

    void main() {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;
        outColor = readTex(src, uv);

        vec2 p = uv * 2.0 - 1.0;
        p.x *= resolution.x / resolution.y;

        float l = max(length(p) - radius, 0.);
        outColor *= 1. - pow(l, power) * intensity;
    }
    `,chromatic:`
    ${W}
    ${L}

    uniform float intensity;
    uniform float radius;
    uniform float power;


    vec4 mirrorTex(sampler2D tex, vec2 uv) {
        vec2 uv2 = 1. - abs(1. - mod(uv, 2.0));
        return texture(tex, uv2);
    }

    void main() {
        vec2 uv = (gl_FragCoord.xy - offset) / resolution;

        vec2 p = uv * 2.0 - 1.0;
        p.x *= resolution.x / resolution.y;

        float l = max(length(p) - radius, 0.);
        float d = pow(l, power) * (intensity * 0.1);

        vec2 uvR = (uv - .5) / (1.0 + d * 1.) + 0.5;
        vec2 uvG = (uv - .5) / (1.0 + d * 2.) + 0.5;
        vec2 uvB = (uv - .5) / (1.0 + d * 3.) + 0.5;

        vec4 cr = mirrorTex(src, uvR);
        vec4 cg = mirrorTex(src, uvG);
        vec4 cb = mirrorTex(src, uvB);

        outColor = vec4(cr.r, cg.g, cb.b, (cr.a + cg.a + cb.a) / 3.0);
    }
    `};function gs(t){if(!t.src||t.src.startsWith("data:"))return!1;try{return new URL(t.src,location.href).origin!==location.origin}catch{return!1}}async function ws(t){const e=await(await fetch(t)).blob();return URL.createObjectURL(e)}async function ys(t){const e=Array.from(t.querySelectorAll("img")).filter(s=>s.complete&&s.naturalWidth>0&&gs(s));if(e.length===0)return()=>{};const r=new Map,i=[];return await Promise.all(e.map(async s=>{try{const n=await ws(s.src);r.set(s,s.src),i.push(n),await new Promise(o=>{s.addEventListener("load",()=>o(),{once:!0}),s.src=n})}catch{}})),()=>{for(const[s,n]of r)s.src=n;for(const s of i)URL.revokeObjectURL(s)}}var _s=["margin-top","margin-right","margin-bottom","margin-left"],bs=["position","top","right","bottom","left","float","flex","flex-grow","flex-shrink","flex-basis","align-self","justify-self","place-self","order","grid-column","grid-column-start","grid-column-end","grid-row","grid-row-start","grid-row-end","grid-area"],zr=new WeakMap,Br=new WeakMap,Wr=new WeakMap,Lr=new WeakMap,Or=new WeakMap,Xr=new WeakMap;async function xs(t,e){const r=t.getContext("2d");if(!r)throw new Error("Failed to get 2d context from layoutsubtree canvas");const{onCapture:i,maxSize:s}=e;let n=null,o=null;const c=new Promise(u=>{o=u});t.onpaint=()=>{const u=t.firstElementChild;if(!u||t.width===0||t.height===0)return;r.clearRect(0,0,t.width,t.height),r.drawElementImage(u,0,0);let h=t.width,v=t.height;if(s&&(h>s||v>s)){const b=Math.min(s/h,s/v);h=Math.floor(h*b),v=Math.floor(v*b)}(!n||n.width!==h||n.height!==v)&&(n=new OffscreenCanvas(h,v));const p=n.getContext("2d");if(p){if(p.clearRect(0,0,h,v),p.drawImage(t,0,0,h,v),r.clearRect(0,0,t.width,t.height),o){o(n),o=null;return}i(n)}};const f=new ResizeObserver(u=>{for(const h of u){const v=h.devicePixelContentBoxSize?.[0];if(v)t.width=v.inlineSize,t.height=v.blockSize;else{const p=h.borderBoxSize?.[0];if(p){const b=window.devicePixelRatio;t.width=Math.round(p.inlineSize*b),t.height=Math.round(p.blockSize*b)}}}t.requestPaint()});f.observe(t,{box:"device-pixel-content-box"}),zr.set(t,f);const l=t.firstElementChild;let m="";if(l){const u=new ResizeObserver(h=>{const v=h[0].borderBoxSize?.[0];if(!v)return;const p=`${Math.round(v.blockSize)}px`;p!==m&&(m=p,t.style.setProperty("height",p))});u.observe(l),Br.set(t,u)}return c}function Es(t){t.onpaint=null;const e=zr.get(t);e&&(e.disconnect(),zr.delete(t));const r=Br.get(t);r&&(r.disconnect(),Br.delete(t))}async function Ts(t,e){const r=t.getBoundingClientRect(),i=document.createElement("canvas");i.setAttribute("layoutsubtree",""),i.className=t.className;const s=t.getAttribute("style");s&&i.setAttribute("style",s),i.style.setProperty("padding","0"),i.style.setProperty("border","none"),i.style.setProperty("box-sizing","content-box"),i.style.setProperty("background","transparent");const n=getComputedStyle(t),o=n.display==="inline"?"block":n.display;i.style.setProperty("display",o);for(const l of _s)i.style.setProperty(l,n.getPropertyValue(l));for(const l of bs)i.style.setProperty(l,n.getPropertyValue(l));t.style.width.endsWith("px")?i.style.setProperty("width",`${r.width}px`):i.style.setProperty("width","100%"),i.style.height||i.style.setProperty("height",`${r.height}px`);const c=window.devicePixelRatio;i.width=Math.round(r.width*c),i.height=Math.round(r.height*c),Wr.set(t,t.style.margin),Lr.set(t,t.style.width),Or.set(t,t.style.boxSizing),t.parentNode?.insertBefore(i,t),i.appendChild(t),t.style.setProperty("margin","0"),t.style.setProperty("width","100%"),t.style.setProperty("box-sizing","border-box");const f=await ys(t);return Xr.set(i,f),{canvas:i,initialCapture:await xs(i,e)}}function ni(t,e){Es(t);const r=Xr.get(t);r&&(r(),Xr.delete(t)),t.parentNode?.insertBefore(e,t),t.remove();const i=Wr.get(e);i!==void 0&&(e.style.margin=i,Wr.delete(e));const s=Lr.get(e);s!==void 0&&(e.style.width=s,Lr.delete(e));const n=Or.get(e);n!==void 0&&(e.style.boxSizing=n,Or.delete(e))}var mt;function Ps(){if(mt!==void 0)return mt;try{const t=document.createElement("canvas"),e=t.getContext("2d");mt=e!==null&&typeof e.drawElementImage=="function"&&typeof t.requestPaint=="function"}catch{mt=!1}return mt}function Fs(t){const e=typeof window<"u"?window.devicePixelRatio:1;let r;t.scrollPadding===void 0?r=[.1,.1]:t.scrollPadding===!1?r=[0,0]:Array.isArray(t.scrollPadding)?r=[t.scrollPadding[0]??.1,t.scrollPadding[1]??.1]:r=[t.scrollPadding,t.scrollPadding];let i;return t.postEffect===void 0?i=[]:Array.isArray(t.postEffect)?i=t.postEffect:i=[t.postEffect],{pixelRatio:t.pixelRatio??e,zIndex:t.zIndex??void 0,autoplay:t.autoplay??!0,fixedCanvas:t.scrollPadding===!1,scrollPadding:r,wrapper:t.wrapper,postEffects:i}}var qe=function(t,e,r,i,s){if(i==="m")throw new TypeError("Private method is not writable");if(i==="a"&&!s)throw new TypeError("Private accessor was defined without a setter");if(typeof e=="function"?t!==e||!s:!e.has(t))throw new TypeError("Cannot write private member to an object whose class did not declare it");return i==="a"?s.call(t,r):s?s.value=r:e.set(t,r),r},ve=function(t,e,r,i){if(r==="a"&&!i)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!i:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return r==="m"?i:r==="a"?i.call(t):i?i.value:e.get(t)},rt,Jt,ct,gt,Je,Dr,Ri,fi,X=class{constructor(t,e,r){rt.add(this),this.wrapS="clamp",this.wrapT="clamp",this.minFilter="linear",this.magFilter="linear",this.needsUpdate=!0,this.source=null,Jt.set(this,void 0),ct.set(this,!1),gt.set(this,void 0),Je.set(this,void 0),qe(this,Jt,t,"f"),this.gl=t.gl;const i=r?.externalHandle;qe(this,Je,i!==void 0,"f"),i!==void 0?(this.texture=i,qe(this,ct,!0,"f"),this.needsUpdate=!1):ve(this,rt,"m",Dr).call(this),e&&(this.source=e),qe(this,gt,r?.autoRegister!==!1&&!ve(this,Je,"f"),"f"),ve(this,gt,"f")&&t.addResource(this)}restore(){ve(this,Je,"f")||(ve(this,rt,"m",Dr).call(this),qe(this,ct,!1,"f"),this.needsUpdate=!0)}bind(t){const e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.texture),this.needsUpdate&&(ve(this,rt,"m",Ri).call(this),this.needsUpdate=!1)}dispose(){ve(this,gt,"f")&&ve(this,Jt,"f").removeResource(this),ve(this,Je,"f")||this.gl.deleteTexture(this.texture)}};Jt=new WeakMap,ct=new WeakMap,gt=new WeakMap,Je=new WeakMap,rt=new WeakSet,Dr=function(){const e=this.gl.createTexture();if(!e)throw new Error("[VFX-JS] Failed to create texture");this.texture=e},Ri=function(){const e=this.gl,r=this.source;if(e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),e.pixelStorei(e.UNPACK_ALIGNMENT,4),r)try{e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,r)}catch(i){console.error(i)}else if(!ve(this,ct,"f")){const i=new Uint8Array([0,0,0,0]);e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,i)}ve(this,rt,"m",fi).call(this),qe(this,ct,!0,"f")},fi=function(){const e=this.gl;e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,ci(e,this.wrapS)),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,ci(e,this.wrapT)),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,li(e,this.minFilter)),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,li(e,this.magFilter))};function ci(t,e){return e==="repeat"?t.REPEAT:e==="mirror"?t.MIRRORED_REPEAT:t.CLAMP_TO_EDGE}function li(t,e){return e==="nearest"?t.NEAREST:t.LINEAR}function Hr(t){return new Promise((e,r)=>{const i=new Image;i.crossOrigin="anonymous",i.onload=()=>e(i),i.onerror=r,i.src=t})}var Ss=function(t,e,r,i,s){if(i==="m")throw new TypeError("Private method is not writable");if(i==="a"&&!s)throw new TypeError("Private accessor was defined without a setter");if(typeof e=="function"?t!==e||!s:!e.has(t))throw new TypeError("Cannot write private member to an object whose class did not declare it");return i==="a"?s.call(t,r):s?s.value=r:e.set(t,r),r},wt=function(t,e,r,i){if(r==="a"&&!i)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!i:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return r==="m"?i:r==="a"?i.call(t):i?i.value:e.get(t)},yt,zt,Yt,Xt=class{constructor(t,e,r,i={}){yt.add(this),zt.set(this,void 0),Ss(this,zt,t,"f"),this.gl=t.gl,this.width=Math.max(1,Math.floor(e)),this.height=Math.max(1,Math.floor(r)),this.float=i.float??!1,this.mipmap=i.mipmap??!1,this.texture=new X(t,void 0,{autoRegister:!1});const s=i.wrap;s!==void 0&&(typeof s=="string"?(this.texture.wrapS=s,this.texture.wrapT=s):(this.texture.wrapS=s[0],this.texture.wrapT=s[1])),i.filter!==void 0&&(this.texture.minFilter=i.filter,this.texture.magFilter=i.filter),wt(this,yt,"m",Yt).call(this),t.addResource(this)}setSize(t,e){const r=Math.max(1,Math.floor(t)),i=Math.max(1,Math.floor(e));r===this.width&&i===this.height||(this.width=r,this.height=i,wt(this,yt,"m",Yt).call(this))}restore(){this.texture.restore(),wt(this,yt,"m",Yt).call(this)}dispose(){wt(this,zt,"f").removeResource(this),this.gl.deleteFramebuffer(this.fbo),this.texture.dispose()}generateMipmaps(){if(!this.mipmap)return;const t=this.gl;t.bindTexture(t.TEXTURE_2D,this.texture.texture),t.generateMipmap(t.TEXTURE_2D),t.bindTexture(t.TEXTURE_2D,null)}};zt=new WeakMap,yt=new WeakSet,Yt=function(){const e=this.gl,r=this.fbo,i=e.createFramebuffer();if(!i)throw new Error("[VFX-JS] Failed to create framebuffer");this.fbo=i;const s=this.texture.texture;e.bindTexture(e.TEXTURE_2D,s);const n=wt(this,zt,"f").floatLinearFilter,o=this.float?n?e.RGBA32F:e.RGBA16F:e.RGBA8,c=this.float?n?e.FLOAT:e.HALF_FLOAT:e.UNSIGNED_BYTE;if(this.mipmap){const v=Math.floor(Math.log2(Math.max(this.width,this.height)))+1;let p=this.width,b=this.height;for(let P=0;P<v;P++)e.texImage2D(e.TEXTURE_2D,P,o,p,b,0,e.RGBA,c,null),p=Math.max(1,p>>1),b=Math.max(1,b>>1)}else e.texImage2D(e.TEXTURE_2D,0,o,this.width,this.height,0,e.RGBA,c,null);const f=this.texture.minFilter==="nearest"?e.NEAREST:e.LINEAR,l=this.texture.magFilter==="nearest"?e.NEAREST:e.LINEAR,m=this.mipmap?this.texture.minFilter==="nearest"?e.NEAREST_MIPMAP_NEAREST:e.LINEAR_MIPMAP_LINEAR:f,u=hi(e,this.texture.wrapS),h=hi(e,this.texture.wrapT);e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,m),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,l),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,u),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,h),e.bindFramebuffer(e.FRAMEBUFFER,i),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,s,0),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindTexture(e.TEXTURE_2D,null),this.texture.needsUpdate=!1,this.texture.source=null,r&&e.deleteFramebuffer(r)};function hi(t,e){return e==="repeat"?t.REPEAT:e==="mirror"?t.MIRRORED_REPEAT:t.CLAMP_TO_EDGE}function Nr(t,e,r,i){return{x:t.left+r,y:e-i-t.bottom,w:t.right-t.left,h:t.bottom-t.top}}function lt(t,e,r,i){return{x:t,y:e,w:r,h:i}}var Be=function(t,e,r,i,s){if(i==="m")throw new TypeError("Private method is not writable");if(i==="a"&&!s)throw new TypeError("Private accessor was defined without a setter");if(typeof e=="function"?t!==e||!s:!e.has(t))throw new TypeError("Cannot write private member to an object whose class did not declare it");return i==="a"?s.call(t,r):s?s.value=r:e.set(t,r),r},ie=function(t,e,r,i){if(r==="a"&&!i)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!i:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return r==="m"?i:r==="a"?i.call(t):i?i.value:e.get(t)},Ye,Ke,_t,fe,Dt=class{constructor(t,e,r,i,s,n={}){Ye.set(this,void 0),Ke.set(this,void 0),_t.set(this,void 0),fe.set(this,void 0),Be(this,Ye,e,"f"),Be(this,Ke,r,"f"),Be(this,_t,i,"f");const o=e*i,c=r*i,f={float:s,wrap:n.wrap,filter:n.filter,mipmap:n.mipmap};Be(this,fe,[new Xt(t,o,c,f),new Xt(t,o,c,f)],"f")}get texture(){return ie(this,fe,"f")[0].texture}get target(){return ie(this,fe,"f")[1]}resize(t,e){if(t===ie(this,Ye,"f")&&e===ie(this,Ke,"f"))return;Be(this,Ye,t,"f"),Be(this,Ke,e,"f");const r=t*ie(this,_t,"f"),i=e*ie(this,_t,"f");ie(this,fe,"f")[0].setSize(r,i),ie(this,fe,"f")[1].setSize(r,i)}swap(){Be(this,fe,[ie(this,fe,"f")[1],ie(this,fe,"f")[0]],"f")}getViewport(){return lt(0,0,ie(this,Ye,"f"),ie(this,Ke,"f"))}dispose(){ie(this,fe,"f")[0].dispose(),ie(this,fe,"f")[1].dispose()}};Ye=new WeakMap,Ke=new WeakMap,_t=new WeakMap,fe=new WeakMap;var Se=class{constructor(t=0,e=0){this.x=0,this.y=0,this.x=t,this.y=e}set(t,e){return this.x=t,this.y=e,this}},Ht=class{constructor(t=0,e=0,r=0,i=0){this.x=0,this.y=0,this.z=0,this.w=0,this.x=t,this.y=e,this.z=r,this.w=i}set(t,e,r,i){return this.x=t,this.y=e,this.z=r,this.w=i,this}},$t=function(t,e,r,i,s){if(i==="m")throw new TypeError("Private method is not writable");if(i==="a"&&!s)throw new TypeError("Private accessor was defined without a setter");if(typeof e=="function"?t!==e||!s:!e.has(t))throw new TypeError("Cannot write private member to an object whose class did not declare it");return i==="a"?s.call(t,r):s?s.value=r:e.set(t,r),r},pe=function(t,e,r,i){if(r==="a"&&!i)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!i:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return r==="m"?i:r==="a"?i.call(t):i?i.value:e.get(t)},Kt,Qt,mr,gr,Bt,ht,Gr;function Mi(t){return/#version\s+300\s+es\b/.test(t)?"300 es":/#version\s+100\b/.test(t)||/\bgl_FragColor\b|\btexture2D\b|\bvarying\b|\battribute\b/.test(t)?"100":"300 es"}var Ai=class{constructor(t,e,r,i){Kt.add(this),Qt.set(this,void 0),mr.set(this,void 0),gr.set(this,void 0),Bt.set(this,void 0),ht.set(this,new Map),$t(this,Qt,t,"f"),this.gl=t.gl,$t(this,mr,e,"f"),$t(this,gr,r,"f"),$t(this,Bt,i??Mi(r),"f"),pe(this,Kt,"m",Gr).call(this),t.addResource(this)}restore(){pe(this,Kt,"m",Gr).call(this)}use(){this.gl.useProgram(this.program)}hasUniform(t){return pe(this,ht,"f").has(t)}uploadUniforms(t){const e=this.gl;let r=0;for(const[i,s]of pe(this,ht,"f")){const n=t[i];if(!n)continue;const o=n.value;if(o!=null){if(Cs(s.type)){o instanceof X&&(o.bind(r),e.uniform1i(s.location,r),r++);continue}o instanceof X||Rs(e,s,o)}}}dispose(){pe(this,Qt,"f").removeResource(this),this.gl.deleteProgram(this.program)}};Qt=new WeakMap,mr=new WeakMap,gr=new WeakMap,Bt=new WeakMap,ht=new WeakMap,Kt=new WeakSet,Gr=function(){const e=this.gl,r=ui(e,e.VERTEX_SHADER,di(pe(this,mr,"f"),pe(this,Bt,"f"))),i=ui(e,e.FRAGMENT_SHADER,di(pe(this,gr,"f"),pe(this,Bt,"f"))),s=e.createProgram();if(!s)throw new Error("[VFX-JS] Failed to create program");if(e.attachShader(s,r),e.attachShader(s,i),e.bindAttribLocation(s,0,"position"),e.linkProgram(s),!e.getProgramParameter(s,e.LINK_STATUS)){const o=e.getProgramInfoLog(s)??"";throw e.deleteShader(r),e.deleteShader(i),e.deleteProgram(s),new Error(`[VFX-JS] Program link failed: ${o}`)}e.detachShader(s,r),e.detachShader(s,i),e.deleteShader(r),e.deleteShader(i),this.program=s,pe(this,ht,"f").clear();const n=e.getProgramParameter(s,e.ACTIVE_UNIFORMS);for(let o=0;o<n;o++){const c=e.getActiveUniform(s,o);if(!c)continue;const f=c.name.replace(/\[0\]$/,""),l=e.getUniformLocation(s,c.name);l&&pe(this,ht,"f").set(f,{location:l,type:c.type,size:c.size})}};function ui(t,e,r){const i=t.createShader(e);if(!i)throw new Error("[VFX-JS] Failed to create shader");if(t.shaderSource(i,r),t.compileShader(i),!t.getShaderParameter(i,t.COMPILE_STATUS)){const s=t.getShaderInfoLog(i)??"";throw t.deleteShader(i),new Error(`[VFX-JS] Shader compile failed: ${s}

${r}`)}return i}function di(t,e){return t.replace(/^\s+/,"").startsWith("#version")||e==="100"?t:`#version 300 es
${t}`}function Cs(t){return t===35678||t===36298||t===36306||t===35682}var vi=new Set;function Rs(t,e,r){const i=e.location,s=e.size>1,n=r,o=r,c=r;switch(e.type){case t.FLOAT:s?t.uniform1fv(i,n):t.uniform1f(i,r);return;case t.FLOAT_VEC2:if(s)t.uniform2fv(i,n);else if(r instanceof Se)t.uniform2f(i,r.x,r.y);else{const f=r;t.uniform2f(i,f[0],f[1])}return;case t.FLOAT_VEC3:if(s)t.uniform3fv(i,n);else{const f=r;t.uniform3f(i,f[0],f[1],f[2])}return;case t.FLOAT_VEC4:if(s)t.uniform4fv(i,n);else if(r instanceof Ht)t.uniform4f(i,r.x,r.y,r.z,r.w);else{const f=r;t.uniform4f(i,f[0],f[1],f[2],f[3])}return;case t.INT:s?t.uniform1iv(i,o):t.uniform1i(i,r);return;case t.INT_VEC2:if(s)t.uniform2iv(i,o);else{const f=r;t.uniform2i(i,f[0],f[1])}return;case t.INT_VEC3:if(s)t.uniform3iv(i,o);else{const f=r;t.uniform3i(i,f[0],f[1],f[2])}return;case t.INT_VEC4:if(s)t.uniform4iv(i,o);else{const f=r;t.uniform4i(i,f[0],f[1],f[2],f[3])}return;case t.BOOL:s?t.uniform1iv(i,o):t.uniform1i(i,r?1:0);return;case t.BOOL_VEC2:if(s)t.uniform2iv(i,o);else{const f=r;t.uniform2i(i,f[0]?1:0,f[1]?1:0)}return;case t.BOOL_VEC3:if(s)t.uniform3iv(i,o);else{const f=r;t.uniform3i(i,f[0]?1:0,f[1]?1:0,f[2]?1:0)}return;case t.BOOL_VEC4:if(s)t.uniform4iv(i,o);else{const f=r;t.uniform4i(i,f[0]?1:0,f[1]?1:0,f[2]?1:0,f[3]?1:0)}return;case t.FLOAT_MAT2:t.uniformMatrix2fv(i,!1,n);return;case t.FLOAT_MAT3:t.uniformMatrix3fv(i,!1,n);return;case t.FLOAT_MAT4:t.uniformMatrix4fv(i,!1,n);return;case t.UNSIGNED_INT:s?t.uniform1uiv(i,c):t.uniform1ui(i,r);return;case t.UNSIGNED_INT_VEC2:if(s)t.uniform2uiv(i,c);else{const f=r;t.uniform2ui(i,f[0],f[1])}return;case t.UNSIGNED_INT_VEC3:if(s)t.uniform3uiv(i,c);else{const f=r;t.uniform3ui(i,f[0],f[1],f[2])}return;case t.UNSIGNED_INT_VEC4:if(s)t.uniform4uiv(i,c);else{const f=r;t.uniform4ui(i,f[0],f[1],f[2],f[3])}return;default:vi.has(e.type)||(vi.add(e.type),console.warn(`[VFX-JS] Unsupported uniform type 0x${e.type.toString(16)}; skipping upload.`));return}}var Vi=class{constructor(t,e,r,i,s,n){this.gl=t.gl,this.program=new Ai(t,e,r,n),this.uniforms=i,this.blend=s}dispose(){this.program.dispose()}};function Ms(t,e,r,i,s,n,o,c){const f=i?i.width/c:n,l=i?i.height/c:o,m=Math.max(0,s.x),u=Math.max(0,s.y),h=Math.min(f,s.x+s.w),v=Math.min(l,s.y+s.h),p=h-m,b=v-u;p<=0||b<=0||(t.bindFramebuffer(t.FRAMEBUFFER,i?i.fbo:null),t.viewport(Math.round(m*c),Math.round(u*c),Math.round(p*c),Math.round(b*c)),Ii(t,r.blend),r.program.use(),r.program.uploadUniforms(r.uniforms),e.draw())}function Ii(t,e){if(e==="none"){t.disable(t.BLEND);return}t.enable(t.BLEND),t.blendEquation(t.FUNC_ADD),e==="premultiplied"?t.blendFuncSeparate(t.ONE,t.ONE_MINUS_SRC_ALPHA,t.ONE,t.ONE_MINUS_SRC_ALPHA):e==="additive"?t.blendFuncSeparate(t.ONE,t.ONE,t.ONE,t.ONE):t.blendFuncSeparate(t.SRC_ALPHA,t.ONE_MINUS_SRC_ALPHA,t.ONE,t.ONE_MINUS_SRC_ALPHA)}var As=class{constructor(t){this.uniforms={src:{value:null},offset:{value:new Se},resolution:{value:new Se},viewport:{value:new Ht}},this.pass=new Vi(t,ms,Ci,this.uniforms,"premultiplied")}setUniforms(t,e,r){this.uniforms.src.value=t,this.uniforms.resolution.value.set(r.w*e,r.h*e),this.uniforms.offset.value.set(r.x*e,r.y*e)}dispose(){this.pass.dispose()}},Vs=t=>{const e=document.implementation.createHTMLDocument("test"),r=e.createRange();r.selectNodeContents(e.documentElement),r.deleteContents();const i=document.createElement("head");return e.documentElement.appendChild(i),e.documentElement.appendChild(r.createContextualFragment(t)),e.documentElement.setAttribute("xmlns",e.documentElement.namespaceURI),new XMLSerializer().serializeToString(e).replace(/<!DOCTYPE html>/,"")};async function $r(t,e,r,i){const s=t.getBoundingClientRect(),n=window.devicePixelRatio,o=Math.ceil(s.width),c=Math.ceil(s.height),f=o*n,l=c*n;let m=1,u=f,h=l;i&&(u>i||h>i)&&(m=Math.min(i/u,i/h),u=Math.floor(u*m),h=Math.floor(h*m));const v=r&&r.width===u&&r.height===h?r:new OffscreenCanvas(u,h),p=t.cloneNode(!0);await Ui(t,p),ki(t,p),p.style.setProperty("opacity",e.toString()),p.style.setProperty("margin","0px"),Is(p),p.style.setProperty("box-sizing","border-box"),p.style.setProperty("width",`${o}px`),p.style.setProperty("height",`${c}px`);const b=p.outerHTML,P=`<svg xmlns="http://www.w3.org/2000/svg" width="${f}" height="${l}"><foreignObject width="100%" height="100%">${Vs(b)}</foreignObject></svg>`;return new Promise((E,w)=>{const y=new Image;y.onload=()=>{const A=v.getContext("2d");if(A===null)return w();A.clearRect(0,0,u,h);const M=n*m;A.scale(M,M),A.drawImage(y,0,0,f,l),A.setTransform(1,0,0,1,0,0),E(v)},y.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(P)}`})}async function Ui(t,e){const r=window.getComputedStyle(t);for(const i of Array.from(r))/(-inline-|-block-|^inline-|^block-)/.test(i)||/^-webkit-.*(start|end|before|after|logical)/.test(i)||e.style.setProperty(i,r.getPropertyValue(i),r.getPropertyPriority(i));if(e.tagName==="INPUT")e.setAttribute("value",e.value);else if(e.tagName==="TEXTAREA")e.innerHTML=e.value;else if(e.tagName==="IMG")try{e.src=await Us(t.src)}catch{}for(let i=0;i<t.children.length;i++)await Ui(t.children[i],e.children[i])}function ki(t,e){if(typeof t.computedStyleMap=="function")try{const r=t.computedStyleMap();for(const i of["margin-top","margin-right","margin-bottom","margin-left"]){const s=r.get(i);s instanceof CSSKeywordValue&&s.value==="auto"&&e.style.setProperty(i,"auto")}}catch{}for(let r=0;r<t.children.length;r++){const i=t.children[r],s=e.children[r];i instanceof HTMLElement&&s instanceof HTMLElement&&ki(i,s)}}function Is(t){let e=t;for(;;){const r=e.style;if(Number.parseFloat(r.paddingTop)>0||Number.parseFloat(r.borderTopWidth)>0||r.getPropertyValue("overflow-x")&&r.getPropertyValue("overflow-x")!=="visible"||r.getPropertyValue("overflow-y")&&r.getPropertyValue("overflow-y")!=="visible"||r.display==="flex"||r.display==="grid"||r.display==="flow-root"||r.display==="inline-block")break;const i=e.firstElementChild;if(!i)break;i.style.setProperty("margin-top","0px"),e=i}for(e=t;;){const r=e.style;if(Number.parseFloat(r.paddingBottom)>0||Number.parseFloat(r.borderBottomWidth)>0||r.getPropertyValue("overflow-x")&&r.getPropertyValue("overflow-x")!=="visible"||r.getPropertyValue("overflow-y")&&r.getPropertyValue("overflow-y")!=="visible"||r.display==="flex"||r.display==="grid"||r.display==="flow-root"||r.display==="inline-block")break;const i=e.lastElementChild;if(!i)break;i.style.setProperty("margin-bottom","0px"),e=i}}async function Us(t){const e=await fetch(t).then(r=>r.blob());return new Promise(r=>{const i=new FileReader;i.onload=function(){r(this.result)},i.readAsDataURL(e)})}var le=function(t,e,r,i,s){if(i==="m")throw new TypeError("Private method is not writable");if(i==="a"&&!s)throw new TypeError("Private accessor was defined without a setter");if(typeof e=="function"?t!==e||!s:!e.has(t))throw new TypeError("Cannot write private member to an object whose class did not declare it");return i==="a"?s.call(t,r):s?s.value=r:e.set(t,r),r},N=function(t,e,r,i){if(r==="a"&&!i)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!i:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return r==="m"?i:r==="a"?i.call(t):i?i.value:e.get(t)},Zt,er,it,wr,st,Ve,bt,jr,tr,rr,ir,xt,ii=Object.freeze({__brand:"EffectQuad"});function ks(t){return t===ii}function zs(t,e){switch(e){case"lines":return t.LINES;case"lineStrip":return t.LINE_STRIP;case"points":return t.POINTS;default:return t.TRIANGLES}}function Bs(t,e){if(e instanceof Float32Array)return t.FLOAT;if(e instanceof Uint8Array)return t.UNSIGNED_BYTE;if(e instanceof Uint16Array)return t.UNSIGNED_SHORT;if(e instanceof Uint32Array)return t.UNSIGNED_INT;if(e instanceof Int8Array)return t.BYTE;if(e instanceof Int16Array)return t.SHORT;if(e instanceof Int32Array)return t.INT;throw new Error("[VFX-JS] Unsupported attribute typed array")}function Ws(t,e){if(ArrayBuffer.isView(e)&&!(e instanceof DataView))return{name:t,data:e,itemSize:2,normalized:!1,perInstance:!1};const r=e;return{name:t,data:r.data,itemSize:r.itemSize,normalized:r.normalized??!1,perInstance:r.perInstance??!1}}var Ls=class{constructor(t,e,r){Zt.add(this),er.set(this,void 0),it.set(this,void 0),wr.set(this,void 0),st.set(this,[]),Ve.set(this,null),this.indexType=0,this.hasIndices=!1,this.drawCount=0,this.drawStart=0,bt.set(this,!1),le(this,er,t,"f"),this.gl=t.gl,le(this,it,e,"f"),le(this,wr,r,"f"),this.mode=zs(this.gl,e.mode),this.instanceCount=e.instanceCount??0,N(this,Zt,"m",jr).call(this),t.addResource(this),le(this,bt,!0,"f")}restore(){le(this,st,[],"f"),le(this,Ve,null,"f"),N(this,Zt,"m",jr).call(this)}draw(){const t=this.gl;t.bindVertexArray(this.vao),this.hasIndices?this.instanceCount>0?t.drawElementsInstanced(this.mode,this.drawCount,this.indexType,this.drawStart*(this.indexType===t.UNSIGNED_INT?4:2),this.instanceCount):t.drawElements(this.mode,this.drawCount,this.indexType,this.drawStart*(this.indexType===t.UNSIGNED_INT?4:2)):this.instanceCount>0?t.drawArraysInstanced(this.mode,this.drawStart,this.drawCount,this.instanceCount):t.drawArrays(this.mode,this.drawStart,this.drawCount)}dispose(){N(this,bt,"f")&&(N(this,er,"f").removeResource(this),le(this,bt,!1,"f"));const t=this.gl;t.deleteVertexArray(this.vao);for(const e of N(this,st,"f"))t.deleteBuffer(e);N(this,Ve,"f")&&t.deleteBuffer(N(this,Ve,"f")),le(this,st,[],"f"),le(this,Ve,null,"f")}};er=new WeakMap,it=new WeakMap,wr=new WeakMap,st=new WeakMap,Ve=new WeakMap,bt=new WeakMap,Zt=new WeakSet,jr=function(){const e=this.gl,r=e.createVertexArray();if(!r)throw new Error("[VFX-JS] Failed to create VAO");this.vao=r,e.bindVertexArray(r);const i=N(this,wr,"f").program;let s=null;for(const[l,m]of Object.entries(N(this,it,"f").attributes)){const u=Ws(l,m),h=e.getAttribLocation(i,u.name);if(h<0)continue;const v=e.createBuffer();if(!v)throw new Error(`[VFX-JS] Failed to create VBO for "${u.name}"`);N(this,st,"f").push(v),e.bindBuffer(e.ARRAY_BUFFER,v),e.bufferData(e.ARRAY_BUFFER,u.data,e.STATIC_DRAW);const p=Bs(e,u.data);e.enableVertexAttribArray(h),p===e.FLOAT||p===e.HALF_FLOAT||u.normalized?e.vertexAttribPointer(h,u.itemSize,p,u.normalized,0,0):e.vertexAttribIPointer(h,u.itemSize,p,0,0),u.perInstance&&e.vertexAttribDivisor(h,1),l==="position"&&s===null&&(s=u.data.length/u.itemSize)}let n=0;const o=N(this,it,"f").indices;if(o){const l=e.createBuffer();if(!l)throw new Error("[VFX-JS] Failed to create IBO");le(this,Ve,l,"f"),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,l),e.bufferData(e.ELEMENT_ARRAY_BUFFER,o,e.STATIC_DRAW),this.hasIndices=!0,this.indexType=o instanceof Uint32Array?e.UNSIGNED_INT:e.UNSIGNED_SHORT,n=o.length}else this.hasIndices=!1;e.bindVertexArray(null),e.bindBuffer(e.ARRAY_BUFFER,null),N(this,Ve,"f")&&e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,null);const c=this.hasIndices?n:s??0,f=N(this,it,"f").drawRange;this.drawStart=f?.start??0,this.drawCount=f?.count!==void 0?f.count:Math.max(0,c-this.drawStart)};var Os=class{constructor(t,e){tr.set(this,void 0),rr.set(this,void 0),ir.set(this,new WeakMap),xt.set(this,new Set),le(this,tr,t,"f"),le(this,rr,e,"f")}get quad(){return N(this,rr,"f")}resolve(t,e){let r=N(this,ir,"f").get(t);r||(r=new Map,N(this,ir,"f").set(t,r));let i=r.get(e);return i||(i=new Ls(N(this,tr,"f"),t,e),r.set(e,i),N(this,xt,"f").add(i)),i}dispose(){for(const t of N(this,xt,"f"))t.dispose();N(this,xt,"f").clear()}};tr=new WeakMap,rr=new WeakMap,ir=new WeakMap,xt=new WeakMap;var G=function(t,e,r,i,s){if(i==="m")throw new TypeError("Private method is not writable");if(i==="a"&&!s)throw new TypeError("Private accessor was defined without a setter");if(typeof e=="function"?t!==e||!s:!e.has(t))throw new TypeError("Cannot write private member to an object whose class did not declare it");return i==="a"?s.call(t,r):s?s.value=r:e.set(t,r),r},g=function(t,e,r,i){if(r==="a"&&!i)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!i:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return r==="m"?i:r==="a"?i.call(t):i?i.value:e.get(t)},me,Ie,ot,at,yr,ut,Wt,He,Ne,Et,ge,Qe,$,Q,zi,pi,Bi,Lt,Wi,Li,sr,mi,Oi=Symbol.for("@vfx-js/effect.resolve-texture"),Xi=Symbol.for("@vfx-js/effect.resolve-rt");function Xs(t){return t[Oi]()}function si(t){return t[Xi]}var Ds=`#version 300 es
precision highp float;
in vec3 position;
out vec2 uv;
out vec2 uvContent;
out vec2 uvSrc;
uniform vec4 contentRectUv;
uniform vec4 srcRectUv;
void main() {
    vec2 bufferUV = position.xy * 0.5 + 0.5;
    uv = bufferUV;
    uvContent = (bufferUV - contentRectUv.xy) / contentRectUv.zw;
    uvSrc = srcRectUv.xy + uvContent * srcRectUv.zw;
    gl_Position = vec4(position, 1.0);
}
`,Hs=`
precision highp float;
attribute vec3 position;
varying vec2 uv;
varying vec2 uvContent;
varying vec2 uvSrc;
uniform vec4 contentRectUv;
uniform vec4 srcRectUv;
void main() {
    vec2 bufferUV = position.xy * 0.5 + 0.5;
    uv = bufferUV;
    uvContent = (bufferUV - contentRectUv.xy) / contentRectUv.zw;
    uvSrc = srcRectUv.xy + uvContent * srcRectUv.zw;
    gl_Position = vec4(position, 1.0);
}
`,Ns=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform sampler2D src;
void main() {
    outColor = texture(src, uv);
}
`,Gs=`
precision highp float;
varying vec2 uv;
uniform sampler2D src;
void main() {
    gl_FragColor = texture2D(src, uv);
}
`,$s=`#version 300 es
precision highp float;
in vec2 uvSrc;
out vec4 outColor;
uniform sampler2D src;
void main() {
    outColor = texture(src, uvSrc);
}
`,js=`
precision highp float;
varying vec2 uvSrc;
uniform sampler2D src;
void main() {
    gl_FragColor = texture2D(src, uvSrc);
}
`,qs=class{constructor(t,e,r,i,s,n){me.add(this),Ie.set(this,void 0),ot.set(this,void 0),at.set(this,void 0),yr.set(this,void 0),ut.set(this,void 0),Wt.set(this,[]),He.set(this,[]),Ne.set(this,[]),Et.set(this,[]),ge.set(this,"init"),Qe.set(this,!1),$.set(this,void 0),Q.set(this,void 0),Lt.set(this,[]),G(this,Ie,t,"f"),G(this,ot,t.gl,"f"),G(this,at,r,"f"),G(this,yr,n,"f"),G(this,ut,new Os(t,e),"f"),G(this,$,{outputBufferW:1,outputBufferH:1,canvasBufferSize:[1,1],outputViewport:{x:0,y:0,w:1,h:1},elementBufferW:1,elementBufferH:1,contentRectUv:[0,0,1,1],srcRectUv:[0,0,1,1]},"f");const o={time:0,deltaTime:0,pixelRatio:r,resolution:[1,1],mouse:[0,0],mouseViewport:[0,0],intersection:0,enterTime:0,leaveTime:0,src:i,target:null,uniforms:{},vfxProps:s,dims:{element:[1,1],elementPixel:[1,1],canvas:[1,1],canvasPixel:[1,1],pixelRatio:r,contentRect:[0,0,1,1],srcRect:[0,0,1,1],canvasRect:[0,0,1,1]},quad:ii,gl:g(this,ot,"f"),createRenderTarget:c=>g(this,me,"m",zi).call(this,c),wrapTexture:(c,f)=>g(this,me,"m",Bi).call(this,c,f),draw:c=>g(this,me,"m",Wi).call(this,c),blit:(c,f,l)=>g(this,me,"m",Li).call(this,c,f,l),onContextRestored:c=>{const f=g(this,Ie,"f").onContextRestored(c);return g(this,Et,"f").push(f),f}};G(this,Q,o,"f")}get ctx(){return g(this,Q,"f")}setPhase(t){G(this,ge,t,"f")}setFrameDims(t){G(this,$,t,"f"),g(this,Q,"f").resolution=[t.canvasBufferSize[0],t.canvasBufferSize[1]];for(const e of g(this,Ne,"f"))e.resolver.resize?.(t.outputBufferW,t.outputBufferH)}setEffectDims(t){g(this,Q,"f").dims=t}setFrameState(t){const e=g(this,Q,"f");e.time=t.time,e.deltaTime=t.deltaTime,e.mouse=t.mouse,e.mouseViewport=t.mouseViewport,e.intersection=t.intersection,e.enterTime=t.enterTime,e.leaveTime=t.leaveTime,e.uniforms=t.uniforms}setSrc(t){g(this,Q,"f").src=t}setOutput(t){g(this,Q,"f").target=t}passthroughCopy(t,e,r){const i=g(this,ge,"f");G(this,ge,"render","f");const s=g(this,Q,"f").target;g(this,Q,"f").target=e;try{const n=g(this,$,"f").outputViewport;g(this,$,"f").outputViewport={...r};const o=g(this,Q,"f").vfxProps.glslVersion==="100"?Gs:Ns;g(this,me,"m",sr).call(this,{frag:o,uniforms:{src:t},target:e}),g(this,$,"f").outputViewport=n}finally{g(this,Q,"f").target=s,G(this,ge,i,"f")}}clearRt(t){const e=g(this,ot,"f"),r=si(t);e.bindFramebuffer(e.FRAMEBUFFER,r.getWriteFbo().fbo),e.viewport(0,0,t.width,t.height),e.clearColor(0,0,0,0),e.disable(e.SCISSOR_TEST),e.clear(e.COLOR_BUFFER_BIT),e.bindFramebuffer(e.FRAMEBUFFER,null)}tickAutoUpdates(){for(const t of g(this,Lt,"f"))t()}dispose(){G(this,ge,"disposed","f");for(const t of g(this,Et,"f"))t();G(this,Et,[],"f");for(const t of g(this,He,"f"))t.resolver.dispose?.();G(this,He,[],"f"),G(this,Ne,[],"f");for(const t of g(this,Wt,"f"))t.dispose();G(this,Wt,[],"f"),g(this,ut,"f").dispose(),G(this,Lt,[],"f")}};Ie=new WeakMap,ot=new WeakMap,at=new WeakMap,yr=new WeakMap,ut=new WeakMap,Wt=new WeakMap,He=new WeakMap,Ne=new WeakMap,Et=new WeakMap,ge=new WeakMap,Qe=new WeakMap,$=new WeakMap,Q=new WeakMap,Lt=new WeakMap,me=new WeakSet,zi=function(e){const r=e?.persistent??!1,i=e?.float??!1,s=gi(e?.wrap),n=e?.filter,o=e?.mipmap??!1,c=o!==!1,f=o===!0,l=e?.size,m=l?l[0]:g(this,$,"f").outputBufferW,u=l?l[1]:g(this,$,"f").outputBufferH;let h,v,p;if(r){const w=l?1:g(this,at,"f"),y=l?m:m/w,A=l?u:u/w,M=new Dt(g(this,Ie,"f"),y,A,w,i,{wrap:s,filter:n,mipmap:c});h={getReadTexture:()=>M.texture,getWriteFbo:()=>M.target,swap:()=>M.swap(),resize:l?void 0:(j,R)=>{M.resize(j/g(this,at,"f"),R/g(this,at,"f"))},dispose:()=>M.dispose()},c&&(h.regenerateMipmaps=()=>M.target.generateMipmaps(),h.mipmapAutoRegen=f),v=()=>M.target.width,p=()=>M.target.height}else{const w=new Xt(g(this,Ie,"f"),m,u,{float:i,wrap:s,filter:n,mipmap:c});h={getReadTexture:()=>w.texture,getWriteFbo:()=>w,resize:l?void 0:(y,A)=>w.setSize(y,A),dispose:()=>w.dispose()},c&&(h.regenerateMipmaps=()=>w.generateMipmaps(),h.mipmapAutoRegen=f),v=()=>w.width,p=()=>w.height}let b;const E=Di(h,v,p,()=>g(this,me,"m",pi).call(this,b));return b={handle:E,resolver:h},g(this,He,"f").push(b),l||g(this,Ne,"f").push(b),E},pi=function(e){const r=g(this,He,"f").indexOf(e);if(r<0)return;g(this,He,"f").splice(r,1);const i=g(this,Ne,"f").indexOf(e);i>=0&&g(this,Ne,"f").splice(i,1),e.resolver.dispose?.()},Bi=function(e,r){const i=gi(r?.wrap),s=r?.filter;let n,o,c,f=null;if(Js(e)){if(!r?.size)throw new Error("[VFX-JS] wrapTexture(WebGLTexture) requires opts.size");const[l,m]=r.size;n=new X(g(this,Ie,"f"),void 0,{autoRegister:!1,externalHandle:e}),o=()=>l,c=()=>m}else{const l=e;n=new X(g(this,Ie,"f"),l);const m=r?.size,u=v=>{if(m)return v==="w"?m[0]:m[1];if(typeof HTMLImageElement<"u"&&l instanceof HTMLImageElement)return v==="w"?l.naturalWidth:l.naturalHeight;if(typeof HTMLVideoElement<"u"&&l instanceof HTMLVideoElement)return v==="w"?l.videoWidth:l.videoHeight;const p=l;return v==="w"?p.width:p.height};o=()=>u("w"),c=()=>u("h");const h=typeof HTMLVideoElement<"u"&&l instanceof HTMLVideoElement||typeof HTMLCanvasElement<"u"&&l instanceof HTMLCanvasElement||typeof OffscreenCanvas<"u"&&l instanceof OffscreenCanvas;(r?.autoUpdate??h)&&(f=()=>{n.needsUpdate=!0})}return n.wrapS=i[0],n.wrapT=i[1],s!==void 0&&(n.minFilter=s,n.magFilter=s),g(this,Wt,"f").push(n),f&&g(this,Lt,"f").push(f),_r(()=>n,o,c)},Wi=function(e){if(g(this,ge,"f")!=="render"){g(this,ge,"f")==="update"&&!g(this,Qe,"f")&&(G(this,Qe,!0,"f"),console.warn("[VFX-JS] ctx.draw() called in update(); ignored. Move draws to render()."));return}g(this,me,"m",sr).call(this,e)},Li=function(e,r,i){if(g(this,ge,"f")!=="render"){g(this,ge,"f")==="update"&&!g(this,Qe,"f")&&(G(this,Qe,!0,"f"),console.warn("[VFX-JS] ctx.blit() called in update(); ignored. Move draws to render()."));return}const s=g(this,Q,"f").vfxProps.glslVersion==="100"?js:$s;g(this,me,"m",sr).call(this,{frag:s,uniforms:{src:e},target:r,blend:i?.blend,swap:i?.swap})},sr=function(e){const r=g(this,ot,"f"),i=e.vert??(g(this,Q,"f").vfxProps.glslVersion==="100"?Hs:Ds),s=g(this,yr,"f").get(i,e.frag,g(this,Q,"f").vfxProps.glslVersion),n=g(this,Q,"f").target,o=e.target===void 0||e.target===null?n:e.target,c=o===null||o===n;let f,l,m,u,h,v,p;if(o===null)f=null,l=g(this,$,"f").outputViewport.x,m=g(this,$,"f").outputViewport.y,u=g(this,$,"f").outputViewport.w,h=g(this,$,"f").outputViewport.h;else{const w=si(o);f=w.getWriteFbo().fbo,c?(l=g(this,$,"f").outputViewport.x,m=g(this,$,"f").outputViewport.y,u=g(this,$,"f").outputViewport.w,h=g(this,$,"f").outputViewport.h):(l=0,m=0,u=o.width,h=o.height),v=w.swap,w.mipmapAutoRegen&&(p=w.regenerateMipmaps)}r.bindFramebuffer(r.FRAMEBUFFER,f),r.viewport(l,m,u,h),r.disable(r.SCISSOR_TEST);const b=e.blend??(o===null?"premultiplied":"none");Ii(r,b),s.use();const P=g(this,me,"m",mi).call(this,e.uniforms);s.uploadUniforms(P);const E=e.geometry??ii;ks(E)?g(this,ut,"f").quad.draw():g(this,ut,"f").resolve(E,s).draw(),p?.(),v&&e.swap!==!1&&v()},mi=function(e){const r={};if(r.contentRectUv={value:g(this,$,"f").contentRectUv},r.srcRectUv={value:g(this,$,"f").srcRectUv},!e)return r;for(const[i,s]of Object.entries(e))r[i]=Ys(s);return r};function Js(t){const e=globalThis.WebGLTexture;if(e&&typeof e=="function"&&t instanceof e)return!0;const r=t;return r.width===void 0&&r.naturalWidth===void 0&&r.videoWidth===void 0}function gi(t){return t===void 0?["clamp","clamp"]:typeof t=="string"?[t,t]:[t[0],t[1]]}function Ys(t){return typeof t=="object"&&t!==null&&"__brand"in t?t.__brand==="EffectRenderTarget"?{value:si(t).getReadTexture()}:{value:Xs(t)}:{value:t}}function _r(t,e,r){const i={__brand:"EffectTexture",get width(){return e()},get height(){return r()}};return Object.defineProperty(i,Oi,{value:t}),i}function Di(t,e,r,i){const s={__brand:"EffectRenderTarget",get width(){return e()},get height(){return r()},dispose:i??(()=>{}),generateMipmaps:()=>t.regenerateMipmaps?.()};return Object.defineProperty(s,Xi,{value:t}),s}function Hi(t){return Di({getReadTexture:()=>t.texture,getWriteFbo:()=>t},()=>t.width,()=>t.height)}function Ni(t){return typeof t=="number"?{top:t,right:t,bottom:t,left:t}:Array.isArray(t)?{top:t[0],right:t[1],bottom:t[2],left:t[3]}:{top:t.top??0,right:t.right??0,bottom:t.bottom??0,left:t.left??0}}function Nt(t){return Ni(t)}var wi={top:0,right:0,bottom:0,left:0};function br(t){return Ni(t)}function qr(t){return{top:t.top,right:t.right,bottom:t.bottom,left:t.left}}function Jr(t){return{top:t.top,left:t.left,right:t.left+Math.ceil(t.right-t.left),bottom:t.top+Math.ceil(t.bottom-t.top)}}function Yr(t,e){return{top:t.top-e.top,right:t.right+e.right,bottom:t.bottom+e.bottom,left:t.left-e.left}}function jt(t,e,r){return Math.min(Math.max(t,e),r)}function Ks(t,e){const[r,i,s,n]=t,[o,c,f,l]=e;return f<=0||l<=0?[0,0,1,1]:[(r-o)/f,(i-c)/l,s/f,n/l]}function Qs(t,e){const r=jt(e.left,t.left,t.right),i=(jt(e.right,t.left,t.right)-r)/(e.right-e.left),s=jt(e.top,t.top,t.bottom);return i*((jt(e.bottom,t.top,t.bottom)-s)/(e.bottom-e.top))}var z=function(t,e,r,i,s){if(i==="m")throw new TypeError("Private method is not writable");if(i==="a"&&!s)throw new TypeError("Private accessor was defined without a setter");if(typeof e=="function"?t!==e||!s:!e.has(t))throw new TypeError("Cannot write private member to an object whose class did not declare it");return i==="a"?s.call(t,r):s?s.value=r:e.set(t,r),r},d=function(t,e,r,i){if(r==="a"&&!i)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!i:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return r==="m"?i:r==="a"?i.call(t):i?i.value:e.get(t)},H,Ot,xr,Er,Tr,Pr,ee,Y,he,Te,ue,nt,Le,Ze,Ae,Fr,ce,or,Tt,Kr,Gi,yi,Ar,$i,_i,Vr,ji,bi=class{constructor(t,e,r,i,s,n,o,c){H.add(this),Ot.set(this,void 0),xr.set(this,void 0),Er.set(this,void 0),Tr.set(this,void 0),Pr.set(this,void 0),ee.set(this,void 0),Y.set(this,void 0),he.set(this,void 0),Te.set(this,[]),ue.set(this,[]),nt.set(this,void 0),Le.set(this,new Set),Ze.set(this,!1),Ae.set(this,void 0),Fr.set(this,Nt(0)),ce.set(this,null),z(this,Ot,t,"f"),z(this,xr,e,"f"),z(this,Er,r,"f"),z(this,Tr,s,"f"),z(this,Pr,c,"f"),z(this,ee,i,"f"),z(this,nt,n,"f"),z(this,Ae,o,"f"),z(this,Y,i.map(()=>d(this,H,"m",Tt).call(this)),"f"),i.length===0&&z(this,ce,d(this,H,"m",Tt).call(this),"f"),z(this,he,d(this,H,"m",or).call(this),"f")}get effects(){return d(this,ee,"f")}get hosts(){return d(this,Y,"f")}get renderingIndices(){return d(this,he,"f")}get stages(){return d(this,ue,"f")}get hitTestPadBuffer(){return d(this,Fr,"f")}async initAll(){for(let t=0;t<d(this,ee,"f").length;t++){const e=d(this,ee,"f")[t],r=d(this,Y,"f")[t];r.setPhase("init");try{e.init&&await e.init(r.ctx)}catch(i){console.error(`[VFX-JS] effect[${t}].init() failed:`,i);for(let s=t-1;s>=0;s--)d(this,H,"m",Kr).call(this,s),d(this,Y,"f")[s].dispose();throw d(this,Y,"f")[t].dispose(),i}r.setPhase("update")}}run(t){if(d(this,Ze,"f")||!t.isVisible)return;z(this,he,d(this,H,"m",or).call(this),"f");const e=d(this,he,"f").length;for(const r of d(this,Y,"f"))r.setFrameState({time:t.time,deltaTime:t.deltaTime,mouse:t.mouse,mouseViewport:t.mouseViewport,intersection:t.intersection,enterTime:t.enterTime,leaveTime:t.leaveTime,uniforms:t.resolvedUniforms});d(this,H,"m",Gi).call(this,t);for(let r=0;r<d(this,Y,"f").length;r++)d(this,Y,"f")[r].setFrameDims(d(this,H,"m",ji).call(this,r,t)),d(this,Y,"f")[r].setEffectDims(d(this,H,"m",$i).call(this,r,t));for(let r=0;r<d(this,ee,"f").length;r++){const i=d(this,ee,"f")[r];if(!i.update)continue;const s=d(this,Y,"f")[r];s.setPhase("update");try{i.update(s.ctx)}catch(n){const o=`${r}:update`;d(this,Le,"f").has(o)||(d(this,Le,"f").add(o),console.warn(`[VFX-JS] effect[${r}].update() threw; skipping this frame's update:`,n))}}if(e===0){(d(this,ce,"f")??d(this,Y,"f")[0]).passthroughCopy(d(this,nt,"f"),t.finalTarget,t.elementRectOnCanvasPx);return}for(let r=0;r<e;r++){const i=d(this,he,"f")[r],s=d(this,Y,"f")[i],n=d(this,ee,"f")[i];if(!n.render)continue;s.setPhase("render"),s.tickAutoUpdates();const o=r===0?d(this,nt,"f"):d(this,Te,"f")[r-1].texHandle;s.setSrc(o);let c;r===e-1?c=t.finalTarget:(c=d(this,Te,"f")[r].rtHandle,s.clearRt(c)),s.setOutput(c);try{n.render(s.ctx)}catch(f){const l=`${i}:render`;d(this,Le,"f").has(l)||(d(this,Le,"f").add(l),console.warn(`[VFX-JS] effect[${i}].render() threw; falling back to passthrough:`,f));const m=d(this,ue,"f")[r].outputViewport;c===null?s.passthroughCopy(o,null,m):r===e-1?s.passthroughCopy(o,c,m):s.passthroughCopy(o,c,{x:0,y:0,w:c.width,h:c.height})}s.setPhase("update")}}dispose(){if(!d(this,Ze,"f")){z(this,Ze,!0,"f");for(let t=d(this,ee,"f").length-1;t>=0;t--)d(this,H,"m",Kr).call(this,t),d(this,Y,"f")[t].dispose();d(this,ce,"f")&&(d(this,ce,"f").dispose(),z(this,ce,null,"f"));for(const t of d(this,Te,"f"))t.fb.dispose();z(this,Te,[],"f"),z(this,ue,[],"f")}}async replaceEffects(t){if(d(this,Ze,"f"))throw new Error("[VFX-JS] replaceEffects on disposed chain");const e=d(this,ee,"f"),r=d(this,Y,"f"),i=new Map;for(let o=0;o<e.length;o++)i.set(e[o],r[o]);const s=new Array(t.length),n=[];for(let o=0;o<t.length;o++){const c=t[o],f=i.get(c);if(f)s[o]=f,i.delete(c);else{const l=d(this,H,"m",Tt).call(this);s[o]=l,n.push({host:l,effect:c})}}for(let o=0;o<n.length;o++){const{host:c,effect:f}=n[o];c.setPhase("init");try{f.init&&await f.init(c.ctx),c.setPhase("update")}catch(l){console.error("[VFX-JS] replaceEffects: new effect init() failed:",l);for(let m=o-1;m>=0;m--){const u=n[m];if(u.effect.dispose)try{u.effect.dispose()}catch(h){console.error("[VFX-JS] dispose during init rollback threw:",h)}u.host.dispose()}throw c.dispose(),l}}for(const[o,c]of i){if(o.dispose)try{o.dispose()}catch(f){console.error("[VFX-JS] effect.dispose() threw during replaceEffects:",f)}c.dispose()}for(const o of d(this,Te,"f"))o.fb.dispose();z(this,Te,[],"f"),z(this,ue,[],"f"),t.length===0&&!d(this,ce,"f")?z(this,ce,d(this,H,"m",Tt).call(this),"f"):t.length>0&&d(this,ce,"f")&&(d(this,ce,"f").dispose(),z(this,ce,null,"f")),z(this,ee,t,"f"),z(this,Y,s,"f"),z(this,he,d(this,H,"m",or).call(this),"f"),d(this,Le,"f").clear()}};Ot=new WeakMap,xr=new WeakMap,Er=new WeakMap,Tr=new WeakMap,Pr=new WeakMap,ee=new WeakMap,Y=new WeakMap,he=new WeakMap,Te=new WeakMap,ue=new WeakMap,nt=new WeakMap,Le=new WeakMap,Ze=new WeakMap,Ae=new WeakMap,Fr=new WeakMap,ce=new WeakMap,H=new WeakSet,or=function(){return d(this,ee,"f").map((e,r)=>typeof e.render=="function"&&e.enabled!==!1?r:-1).filter(e=>e>=0)},Tt=function(){return new qs(d(this,Ot,"f"),d(this,xr,"f"),d(this,Er,"f"),d(this,nt,"f"),d(this,Tr,"f"),d(this,Pr,"f"))},Kr=function(e){const r=d(this,ee,"f")[e];if(r.dispose)try{r.dispose()}catch(i){console.error(`[VFX-JS] effect[${e}].dispose() threw:`,i)}},Gi=function(e){const r=d(this,he,"f").length;if(z(this,ue,new Array(r),"f"),r===0)return;const i=d(this,Ae,"f")?e.canvasBufferSize:e.elementBufferSize,s=[0,0,i[0],i[1]],n=d(this,H,"m",Vr).call(this,e);let o=s;for(let u=0;u<r;u++){const h=d(this,he,"f")[u],v=d(this,ee,"f")[h],p=u===r-1,b=d(this,H,"m",yi).call(this,v,o,s,n,e)??o,P=[b[2],b[3]],E=Ks(s,b),w=p?{x:e.elementRectOnCanvasPx.x+b[0],y:e.elementRectOnCanvasPx.y+b[1],w:P[0],h:P[1]}:{x:0,y:0,w:P[0],h:P[1]};d(this,ue,"f")[u]={dstRect:b,dstBufferSize:P,contentRectUv:E,outputViewport:w},p||d(this,H,"m",_i).call(this,u,P),o=b}const[c,f,l,m]=d(this,ue,"f")[r-1].dstRect;z(this,Fr,Nt({top:Math.max(0,f+m-i[1]),right:Math.max(0,c+l-i[0]),bottom:Math.max(0,-f),left:Math.max(0,-c)}),"f")},yi=function(e,r,i,s,n){if(e.outputRect)return e.outputRect(d(this,H,"m",Ar).call(this,n,i,r,s))},Ar=function(e,r,i,s){const n=e.canvasBufferSize[0]/e.canvasSize[0]||1;return{element:d(this,Ae,"f")?e.canvasSize:e.elementSize,elementPixel:d(this,Ae,"f")?e.canvasBufferSize:e.elementBufferSize,canvas:e.canvasSize,canvasPixel:e.canvasBufferSize,pixelRatio:n,contentRect:r,srcRect:i,canvasRect:s}},$i=function(e,r){const i=d(this,Ae,"f")?r.canvasBufferSize:r.elementBufferSize,s=[0,0,i[0],i[1]],n=d(this,H,"m",Vr).call(this,r),o=d(this,he,"f").indexOf(e),c=o<=0?s:d(this,ue,"f")[o-1].dstRect;return d(this,H,"m",Ar).call(this,r,s,c,n)},_i=function(e,r){const i=d(this,Te,"f")[e];if(i&&i.fb.width===r[0]&&i.fb.height===r[1])return;i&&i.fb.dispose();const s=new Xt(d(this,Ot,"f"),r[0],r[1]),n=Hi(s),o=_r(()=>s.texture,()=>s.width,()=>s.height);d(this,Te,"f")[e]={fb:s,rtHandle:n,texHandle:o,bufferSize:r}},Vr=function(e){const[r,i]=e.canvasBufferSize;if(d(this,Ae,"f"))return[0,0,r,i];const{x:s,y:n}=e.elementRectOnCanvasPx;return[-s,-n,r,i]},ji=function(e,r){const i=d(this,he,"f").indexOf(e);let s,n,o,c,f;if(i<0)s=r.elementBufferSize[0],n=r.elementBufferSize[1],o={x:0,y:0,w:s,h:n},c=[0,0,1,1],f=[0,0,1,1];else{const l=d(this,ue,"f")[i];s=l.dstBufferSize[0],n=l.dstBufferSize[1],o=l.outputViewport,c=l.contentRectUv,f=i===0?[0,0,1,1]:d(this,ue,"f")[i-1].contentRectUv}return{outputBufferW:s,outputBufferH:n,canvasBufferSize:r.canvasBufferSize,outputViewport:o,elementBufferW:r.elementBufferSize[0],elementBufferH:r.elementBufferSize[1],contentRectUv:c,srcRectUv:f}};function ke(t){this.data=t,this.pos=0}ke.prototype.readByte=function(){return this.data[this.pos++]};ke.prototype.peekByte=function(){return this.data[this.pos]};ke.prototype.readBytes=function(t){return this.data.subarray(this.pos,this.pos+=t)};ke.prototype.peekBytes=function(t){return this.data.subarray(this.pos,this.pos+t)};ke.prototype.readString=function(t){for(var e="",r=0;r<t;r++)e+=String.fromCharCode(this.readByte());return e};ke.prototype.readBitArray=function(){for(var t=[],e=this.readByte(),r=7;r>=0;r--)t.push(!!(e&1<<r));return t};ke.prototype.readUnsigned=function(t){var e=this.readBytes(2);return t?(e[1]<<8)+e[0]:(e[0]<<8)+e[1]};function Gt(t){this.stream=new ke(t),this.output={}}Gt.prototype.parse=function(t){return this.parseParts(this.output,t),this.output};Gt.prototype.parseParts=function(t,e){for(var r=0;r<e.length;r++){var i=e[r];this.parsePart(t,i)}};Gt.prototype.parsePart=function(t,e){var r=e.label,i;if(!(e.requires&&!e.requires(this.stream,this.output,t)))if(e.loop){for(var s=[];e.loop(this.stream);){var n={};this.parseParts(n,e.parts),s.push(n)}t[r]=s}else e.parts?(i={},this.parseParts(i,e.parts),t[r]=i):e.parser?(i=e.parser(this.stream,this.output,t),e.skip||(t[r]=i)):e.bits&&(t[r]=this.parseBits(e.bits))};function Zs(t){return t.reduce(function(e,r){return e*2+r},0)}Gt.prototype.parseBits=function(t){var e={},r=this.stream.readBitArray();for(var i in t){var s=t[i];s.length?e[i]=Zs(r.slice(s.index,s.index+s.length)):e[i]=r[s.index]}return e};var B={readByte:function(){return function(t){return t.readByte()}},readBytes:function(t){return function(e){return e.readBytes(t)}},readString:function(t){return function(e){return e.readString(t)}},readUnsigned:function(t){return function(e){return e.readUnsigned(t)}},readArray:function(t,e){return function(r,i,s){for(var n=e(r,i,s),o=new Array(n),c=0;c<n;c++)o[c]=r.readBytes(t);return o}}},Sr={label:"blocks",parser:function(t){for(var e=[],r=0,i=0,s=t.readByte();s!==i;s=t.readByte())e.push(t.readBytes(s)),r+=s;var n=new Uint8Array(r);r=0;for(var o=0;o<e.length;o++)n.set(e[o],r),r+=e[o].length;return n}},eo={label:"gce",requires:function(t){var e=t.peekBytes(2);return e[0]===33&&e[1]===249},parts:[{label:"codes",parser:B.readBytes(2),skip:!0},{label:"byteSize",parser:B.readByte()},{label:"extras",bits:{future:{index:0,length:3},disposal:{index:3,length:3},userInput:{index:6},transparentColorGiven:{index:7}}},{label:"delay",parser:B.readUnsigned(!0)},{label:"transparentColorIndex",parser:B.readByte()},{label:"terminator",parser:B.readByte(),skip:!0}]},to={label:"image",requires:function(t){return t.peekByte()===44},parts:[{label:"code",parser:B.readByte(),skip:!0},{label:"descriptor",parts:[{label:"left",parser:B.readUnsigned(!0)},{label:"top",parser:B.readUnsigned(!0)},{label:"width",parser:B.readUnsigned(!0)},{label:"height",parser:B.readUnsigned(!0)},{label:"lct",bits:{exists:{index:0},interlaced:{index:1},sort:{index:2},future:{index:3,length:2},size:{index:5,length:3}}}]},{label:"lct",requires:function(t,e,r){return r.descriptor.lct.exists},parser:B.readArray(3,function(t,e,r){return Math.pow(2,r.descriptor.lct.size+1)})},{label:"data",parts:[{label:"minCodeSize",parser:B.readByte()},Sr]}]},ro={label:"text",requires:function(t){var e=t.peekBytes(2);return e[0]===33&&e[1]===1},parts:[{label:"codes",parser:B.readBytes(2),skip:!0},{label:"blockSize",parser:B.readByte()},{label:"preData",parser:function(t,e,r){return t.readBytes(r.text.blockSize)}},Sr]},io={label:"frames",parts:[eo,{label:"application",requires:function(t,e,r){var i=t.peekBytes(2);return i[0]===33&&i[1]===255},parts:[{label:"codes",parser:B.readBytes(2),skip:!0},{label:"blockSize",parser:B.readByte()},{label:"id",parser:function(t,e,r){return t.readString(r.blockSize)}},Sr]},{label:"comment",requires:function(t,e,r){var i=t.peekBytes(2);return i[0]===33&&i[1]===254},parts:[{label:"codes",parser:B.readBytes(2),skip:!0},Sr]},to,ro],loop:function(t){var e=t.peekByte();return e===33||e===44}},so=[{label:"header",parts:[{label:"signature",parser:B.readString(3)},{label:"version",parser:B.readString(3)}]},{label:"lsd",parts:[{label:"width",parser:B.readUnsigned(!0)},{label:"height",parser:B.readUnsigned(!0)},{label:"gct",bits:{exists:{index:0},resolution:{index:1,length:3},sort:{index:4},size:{index:5,length:3}}},{label:"backgroundColorIndex",parser:B.readByte()},{label:"pixelAspectRatio",parser:B.readByte()}]},{label:"gct",requires:function(t,e){return e.lsd.gct.exists},parser:B.readArray(3,function(t,e){return Math.pow(2,e.lsd.gct.size+1)})},io];function oi(t){var e=new Uint8Array(t),r=new Gt(e);this.raw=r.parse(so),this.raw.hasImages=!1;for(var i=0;i<this.raw.frames.length;i++)if(this.raw.frames[i].image){this.raw.hasImages=!0;break}}oi.prototype.decompressFrame=function(t,e){if(t>=this.raw.frames.length)return null;var r=this.raw.frames[t];if(r.image){var i=r.image.descriptor.width*r.image.descriptor.height,s=o(r.image.data.minCodeSize,r.image.data.blocks,i);r.image.descriptor.lct.interlaced&&(s=c(s,r.image.descriptor.width));var n={pixels:s,dims:{top:r.image.descriptor.top,left:r.image.descriptor.left,width:r.image.descriptor.width,height:r.image.descriptor.height}};return r.image.descriptor.lct&&r.image.descriptor.lct.exists?n.colorTable=r.image.lct:n.colorTable=this.raw.gct,r.gce&&(n.delay=(r.gce.delay||10)*10,n.disposalType=r.gce.extras.disposal,r.gce.extras.transparentColorGiven&&(n.transparentIndex=r.gce.transparentColorIndex)),e&&(n.patch=f(n)),n}return null;function o(l,m,u){var h=4096,v=-1,p=u,b,P,E,w,y,A,M,j,R,I,_,F,D,J,Ce,ze,Z=new Array(u),re=new Array(h),vt=new Array(h),pt=new Array(h+1);for(F=l,P=1<<F,y=P+1,b=P+2,M=v,w=F+1,E=(1<<w)-1,R=0;R<P;R++)re[R]=0,vt[R]=R;for(_=j=D=J=ze=Ce=0,I=0;I<p;){if(J===0){if(j<w){_+=m[Ce]<<j,j+=8,Ce++;continue}if(R=_&E,_>>=w,j-=w,R>b||R==y)break;if(R==P){w=F+1,E=(1<<w)-1,b=P+2,M=v;continue}if(M==v){pt[J++]=vt[R],M=R,D=R;continue}for(A=R,R==b&&(pt[J++]=D,R=M);R>P;)pt[J++]=vt[R],R=re[R];D=vt[R]&255,pt[J++]=D,b<h&&(re[b]=M,vt[b]=D,b++,(b&E)===0&&b<h&&(w++,E+=b)),M=A}J--,Z[ze++]=pt[J],I++}for(I=ze;I<p;I++)Z[I]=0;return Z}function c(l,m){for(var u=new Array(l.length),h=l.length/m,v=function(y,A){var M=l.slice(A*m,(A+1)*m);u.splice.apply(u,[y*m,m].concat(M))},p=[0,4,2,1],b=[8,8,4,2],P=0,E=0;E<4;E++)for(var w=p[E];w<h;w+=b[E])v(w,P),P++;return u}function f(l){for(var m=l.pixels.length,u=new Uint8ClampedArray(m*4),h=0;h<m;h++){var v=h*4,p=l.pixels[h],b=l.colorTable[p];u[v]=b[0],u[v+1]=b[1],u[v+2]=b[2],u[v+3]=p!==l.transparentIndex?255:0}return u}};oi.prototype.decompressFrames=function(t,e,r){e===void 0&&(e=0),r===void 0?r=this.raw.frames.length:r=Math.min(r,this.raw.frames.length);for(var i=[],s=e;s<r;s++)this.raw.frames[s].image&&i.push(this.decompressFrame(s,t));return i};var oo=oi,qi=class Ji{static async create(e,r){const i=await fetch(e).then(c=>c.arrayBuffer()).then(c=>new oo(c)),s=i.decompressFrames(!0,void 0,void 0),{width:n,height:o}=i.raw.lsd;return new Ji(s,n,o,r)}constructor(e,r,i,s){this.frames=[],this.index=0,this.playTime=0,this.frames=e,this.canvas=document.createElement("canvas"),this.ctx=this.canvas.getContext("2d"),this.pixelRatio=s,this.canvas.width=r,this.canvas.height=i,this.startTime=Date.now()}getCanvas(){return this.canvas}update(){const e=Date.now()-this.startTime;for(;this.playTime<e;){const s=this.frames[this.index%this.frames.length];this.playTime+=s.delay,this.index++}const r=this.frames[this.index%this.frames.length],i=new ImageData(r.patch,r.dims.width,r.dims.height);this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height),this.ctx.putImageData(i,r.dims.left,r.dims.top)}},de=function(t,e,r,i){if(r==="a"&&!i)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!i:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return r==="m"?i:r==="a"?i.call(t):i?i.value:e.get(t)},Pt,Ft,St,Qr,Zr,ao=class{constructor(t){this.isContextLost=!1,Pt.set(this,new Set),Ft.set(this,new Set),St.set(this,new Set),Qr.set(this,r=>{r.preventDefault(),this.isContextLost=!0;for(const i of de(this,Ft,"f"))i()}),Zr.set(this,()=>{this.isContextLost=!1;const r=this.gl;r.getExtension("EXT_color_buffer_float"),r.getExtension("EXT_color_buffer_half_float");for(const i of de(this,Pt,"f"))i.restore();for(const i of de(this,St,"f"))i()});const e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1,preserveDrawingBuffer:!1});if(!e)throw new Error("[VFX-JS] WebGL2 is not available.");this.gl=e,this.canvas=t,e.getExtension("EXT_color_buffer_float"),e.getExtension("EXT_color_buffer_half_float"),this.floatLinearFilter=!!e.getExtension("OES_texture_float_linear"),this.maxTextureSize=e.getParameter(e.MAX_TEXTURE_SIZE),t.addEventListener("webglcontextlost",de(this,Qr,"f"),!1),t.addEventListener("webglcontextrestored",de(this,Zr,"f"),!1)}setSize(t,e,r){const i=Math.floor(t*r),s=Math.floor(e*r);(this.canvas.width!==i||this.canvas.height!==s)&&(this.canvas.width=i,this.canvas.height=s)}addResource(t){de(this,Pt,"f").add(t)}removeResource(t){de(this,Pt,"f").delete(t)}onContextLost(t){return de(this,Ft,"f").add(t),()=>de(this,Ft,"f").delete(t)}onContextRestored(t){return de(this,St,"f").add(t),()=>de(this,St,"f").delete(t)}};Pt=new WeakMap,Ft=new WeakMap,St=new WeakMap,Qr=new WeakMap,Zr=new WeakMap;var Yi=function(t,e,r,i,s){if(i==="m")throw new TypeError("Private method is not writable");if(i==="a"&&!s)throw new TypeError("Private accessor was defined without a setter");if(typeof e=="function"?t!==e||!s:!e.has(t))throw new TypeError("Cannot write private member to an object whose class did not declare it");return i==="a"?s.call(t,r):s?s.value=r:e.set(t,r),r},qt=function(t,e,r,i){if(r==="a"&&!i)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!i:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return r==="m"?i:r==="a"?i.call(t):i?i.value:e.get(t)},ar,nr,Cr,ei,no=class{constructor(t){ar.add(this),nr.set(this,void 0),Cr.set(this,void 0),Yi(this,nr,t,"f"),this.gl=t.gl,qt(this,ar,"m",ei).call(this),t.addResource(this)}restore(){qt(this,ar,"m",ei).call(this)}draw(){const t=this.gl;t.bindVertexArray(this.vao),t.drawArrays(t.TRIANGLES,0,6)}dispose(){qt(this,nr,"f").removeResource(this),this.gl.deleteVertexArray(this.vao),this.gl.deleteBuffer(qt(this,Cr,"f"))}};nr=new WeakMap,Cr=new WeakMap,ar=new WeakSet,ei=function(){const e=this.gl,r=e.createVertexArray(),i=e.createBuffer();if(!r||!i)throw new Error("[VFX-JS] Failed to create quad VAO");this.vao=r,Yi(this,Cr,i,"f");const s=new Float32Array([-1,-1,0,1,-1,0,-1,1,0,-1,1,0,1,-1,0,1,1,0]);e.bindVertexArray(r),e.bindBuffer(e.ARRAY_BUFFER,i),e.bufferData(e.ARRAY_BUFFER,s,e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,3,e.FLOAT,!1,0,0),e.bindVertexArray(null),e.bindBuffer(e.ARRAY_BUFFER,null)};function ti(t,e,r,i={}){return new Xt(t,e,r,{float:i.float??!1})}function Ki(t,e){const r=e.renderingToBuffer??!1;let i;r?i="none":e.premultipliedAlpha?i="premultiplied":i="normal";const s=e.glslVersion??Mi(e.fragmentShader),n=e.vertexShader??(s==="100"?`
precision highp float;
attribute vec3 position;
void main() {
    gl_Position = vec4(position, 1.0);
}
`:`
precision highp float;
in vec3 position;
void main() {
    gl_Position = vec4(position, 1.0);
}
`);return new Vi(t,n,e.fragmentShader,e.uniforms,i,s)}var We=function(t,e,r,i,s){if(i==="m")throw new TypeError("Private method is not writable");if(i==="a"&&!s)throw new TypeError("Private accessor was defined without a setter");if(typeof e=="function"?t!==e||!s:!e.has(t))throw new TypeError("Cannot write private member to an object whose class did not declare it");return i==="a"?s.call(t,r):s?s.value=r:e.set(t,r),r},V=function(t,e,r,i){if(r==="a"&&!i)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!i:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return r==="m"?i:r==="a"?i.call(t):i?i.value:e.get(t)},q,Ct,Pe,Rt,et,Re,xi=class{constructor(t,e,r,i,s,n,o,c){if(q.set(this,void 0),Ct.set(this,void 0),Pe.set(this,void 0),Rt.set(this,void 0),et.set(this,void 0),Re.set(this,void 0),We(this,Rt,i??!1,"f"),We(this,et,s??!1,"f"),We(this,Re,n,"f"),We(this,Ct,{},"f"),We(this,q,{src:{value:null},offset:{value:new Se},resolution:{value:new Se},viewport:{value:new Ht},time:{value:0},mouse:{value:new Se},passIndex:{value:0}},"f"),r)for(const[f,l]of Object.entries(r))typeof l=="function"?(V(this,Ct,"f")[f]=l,V(this,q,"f")[f]={value:l()}):V(this,q,"f")[f]={value:l};this.pass=Ki(t,{fragmentShader:e,uniforms:V(this,q,"f"),renderingToBuffer:o??!1,premultipliedAlpha:!0,glslVersion:c})}get uniforms(){return V(this,q,"f")}setUniforms(t,e,r,i,s,n){V(this,q,"f").src.value=t,V(this,q,"f").resolution.value.set(r.w*e,r.h*e),V(this,q,"f").offset.value.set(r.x*e,r.y*e),V(this,q,"f").time.value=i,V(this,q,"f").mouse.value.set(s*e,n*e)}updateCustomUniforms(t){for(const[e,r]of Object.entries(V(this,Ct,"f")))V(this,q,"f")[e]&&(V(this,q,"f")[e].value=r());if(t)for(const[e,r]of Object.entries(t))V(this,q,"f")[e]&&(V(this,q,"f")[e].value=r())}initializeBackbuffer(t,e,r,i){V(this,Rt,"f")&&!V(this,Pe,"f")&&(V(this,Re,"f")?We(this,Pe,new Dt(t,V(this,Re,"f")[0],V(this,Re,"f")[1],1,V(this,et,"f")),"f"):We(this,Pe,new Dt(t,e,r,i,V(this,et,"f")),"f"))}resizeBackbuffer(t,e){V(this,Pe,"f")&&!V(this,Re,"f")&&V(this,Pe,"f").resize(t,e)}registerBufferUniform(t){V(this,q,"f")[t]||(V(this,q,"f")[t]={value:null})}get backbuffer(){return V(this,Pe,"f")}get persistent(){return V(this,Rt,"f")}get float(){return V(this,et,"f")}get size(){return V(this,Re,"f")}dispose(){this.pass.dispose(),V(this,Pe,"f")?.dispose()}};q=new WeakMap,Ct=new WeakMap,Pe=new WeakMap,Rt=new WeakMap,et=new WeakMap,Re=new WeakMap;var fo=function(t,e,r,i,s){if(i==="m")throw new TypeError("Private method is not writable");if(i==="a"&&!s)throw new TypeError("Private accessor was defined without a setter");if(typeof e=="function"?t!==e||!s:!e.has(t))throw new TypeError("Cannot write private member to an object whose class did not declare it");return i==="a"?s.call(t,r):s?s.value=r:e.set(t,r),r},je=function(t,e,r,i){if(r==="a"&&!i)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!i:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return r==="m"?i:r==="a"?i.call(t):i?i.value:e.get(t)},fr,Oe,co=class{constructor(t){fr.set(this,void 0),Oe.set(this,new Map),fo(this,fr,t,"f")}get(t,e,r){const i=`${e}\0${t}\0${r??""}`;let s=je(this,Oe,"f").get(i);return s||(s=new Ai(je(this,fr,"f"),t,e,r),je(this,Oe,"f").set(i,s)),s}get size(){return je(this,Oe,"f").size}dispose(){for(const t of je(this,Oe,"f").values())t.dispose();je(this,Oe,"f").clear()}};fr=new WeakMap,Oe=new WeakMap;var k=function(t,e,r,i,s){if(i==="m")throw new TypeError("Private method is not writable");if(i==="a"&&!s)throw new TypeError("Private accessor was defined without a setter");if(typeof e=="function"?t!==e||!s:!e.has(t))throw new TypeError("Cannot write private member to an object whose class did not declare it");return i==="a"?s.call(t,r):s?s.value=r:e.set(t,r),r},a=function(t,e,r,i){if(r==="a"&&!i)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!i:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return r==="m"?i:r==="a"?i.call(t):i?i.value:e.get(t)},T,Ee,Fe,C,De,Ge,dt,ae,oe,O,ft,se,$e,Ue,Mt,cr,At,Me,x,K,Vt,te,It,Xe,we,ye,_e,be,Ut,Qi,kt,lr,hr,Zi,es,ur,ts,ri,Ir,dr,Ei,Rr,Ur,ne,vr,rs,Ti,is,ss,os,Mr=new Map,lo=class{constructor(t,e){T.add(this),Ee.set(this,void 0),Fe.set(this,void 0),C.set(this,void 0),De.set(this,void 0),Ge.set(this,void 0),dt.set(this,void 0),ae.set(this,void 0),oe.set(this,[]),O.set(this,void 0),ft.set(this,new Map),se.set(this,null),$e.set(this,!1),Ue.set(this,new WeakSet),Mt.set(this,{}),cr.set(this,{}),At.set(this,0),Me.set(this,void 0),x.set(this,2),K.set(this,[]),Vt.set(this,Date.now()/1e3),te.set(this,br(0)),It.set(this,br(0)),Xe.set(this,[0,0]),we.set(this,0),ye.set(this,0),_e.set(this,0),be.set(this,0),Ut.set(this,new WeakMap),kt.set(this,async()=>{if(typeof window<"u"){for(const r of a(this,K,"f"))if(r.type==="text"&&r.isInViewport){const i=r.element.getBoundingClientRect(),s=Math.ceil(i.width),n=Math.ceil(i.height);(s!==r.width||n!==r.height)&&(await a(this,T,"m",hr).call(this,r),r.width=s,r.height=n)}for(const r of a(this,K,"f"))if(r.type==="text"&&!r.isInViewport){const i=r.element.getBoundingClientRect(),s=Math.ceil(i.width),n=Math.ceil(i.height);(s!==r.width||n!==r.height)&&(await a(this,T,"m",hr).call(this,r),r.width=s,r.height=n)}}}),lr.set(this,r=>{typeof window<"u"&&(k(this,_e,r.clientX,"f"),k(this,be,window.innerHeight-r.clientY,"f"))}),ur.set(this,()=>{this.isPlaying()&&(this.render(),k(this,Me,requestAnimationFrame(a(this,ur,"f")),"f"))}),k(this,Ee,t,"f"),k(this,Fe,e,"f"),k(this,C,new ao(e),"f"),k(this,De,a(this,C,"f").gl,"f"),a(this,De,"f").clearColor(0,0,0,0),k(this,x,t.pixelRatio,"f"),k(this,Ge,new no(a(this,C,"f")),"f"),k(this,dt,new co(a(this,C,"f")),"f"),typeof window<"u"&&(window.addEventListener("resize",a(this,kt,"f")),window.addEventListener("pointermove",a(this,lr,"f"))),a(this,kt,"f").call(this),k(this,ae,new As(a(this,C,"f")),"f"),a(this,T,"m",rs).call(this,t.postEffects),a(this,C,"f").onContextRestored(()=>{a(this,De,"f").clearColor(0,0,0,0)})}destroy(){this.stop(),typeof window<"u"&&(window.removeEventListener("resize",a(this,kt,"f")),window.removeEventListener("pointermove",a(this,lr,"f"))),a(this,O,"f")?.dispose();for(const t of a(this,ft,"f").values())t?.dispose();for(const t of a(this,oe,"f"))t.pass.dispose();a(this,se,"f")&&(a(this,se,"f").dispose(),k(this,se,null,"f"),k(this,$e,!1,"f")),a(this,ae,"f").dispose(),a(this,dt,"f").dispose(),a(this,Ge,"f").dispose()}async addElement(t,e={},r){if(e.effect!==void 0)return a(this,T,"m",Zi).call(this,t,e,e.effect,r);const i=a(this,T,"m",es).call(this,e),s=t.getBoundingClientRect(),n=ls(t)?Jr(s):qr(s),[o,c]=ns(e.overflow),f=Yr(n,c),l=fs(e.intersection),m=t.style.opacity===""?1:Number.parseFloat(t.style.opacity);let u,h,v=!1;if(t instanceof HTMLImageElement)if(h="img",v=!!t.src.match(/\.gif/i),v){const _=await qi.create(t.src,a(this,x,"f"));Mr.set(t,_),u=new X(a(this,C,"f"),_.getCanvas())}else{const _=await Hr(t.src);u=new X(a(this,C,"f"),_)}else if(t instanceof HTMLVideoElement)u=new X(a(this,C,"f"),t),h="video";else if(t instanceof HTMLCanvasElement)t.hasAttribute("layoutsubtree")&&r?(u=new X(a(this,C,"f"),r),h="hic"):(u=new X(a(this,C,"f"),t),h="canvas");else{const _=await $r(t,m,void 0,this.maxTextureSize);u=new X(a(this,C,"f"),_),h="text"}const[p,b]=cs(e.wrap);u.wrapS=p,u.wrapT=b,u.needsUpdate=!0;const P=e.autoCrop??!0;if(h!=="hic"){if(e.overlay!==!0)if(typeof e.overlay=="number")t.style.setProperty("opacity",e.overlay.toString());else{const _=h==="video"?"0.0001":"0";t.style.setProperty("opacity",_.toString())}}const E={src:{value:u},resolution:{value:new Se},offset:{value:new Se},time:{value:0},enterTime:{value:-1},leaveTime:{value:-1},mouse:{value:new Se},intersection:{value:0},viewport:{value:new Ht},autoCrop:{value:P}},w={};if(e.uniforms!==void 0)for(const[_,F]of Object.entries(e.uniforms))typeof F=="function"?(E[_]={value:F()},w[_]=F):E[_]={value:F};let y;e.backbuffer&&(y=(()=>{const _=(f.right-f.left)*a(this,x,"f"),F=(f.bottom-f.top)*a(this,x,"f");return new Dt(a(this,C,"f"),_,F,a(this,x,"f"),!1)})(),E.backbuffer={value:y.texture});const A=new Map,M=new Map;for(let _=0;_<i.length-1;_++){const F=i[_].target??`pass${_}`;i[_]={...i[_],target:F};const D=i[_].size,J=D?D[0]:(f.right-f.left)*a(this,x,"f"),Ce=D?D[1]:(f.bottom-f.top)*a(this,x,"f");if(i[_].persistent){const ze=D?1:a(this,x,"f"),Z=D?D[0]:f.right-f.left,re=D?D[1]:f.bottom-f.top;M.set(F,new Dt(a(this,C,"f"),Z,re,ze,i[_].float))}else A.set(F,ti(a(this,C,"f"),J,Ce,{float:i[_].float}))}const j=[];for(let _=0;_<i.length;_++){const F=i[_],D=F.frag,J={...E},Ce={};for(const[Z,re]of A)Z!==F.target&&D.match(new RegExp(`uniform\\s+sampler2D\\s+${Z}\\b`))&&(J[Z]={value:re.texture});for(const[Z,re]of M)D.match(new RegExp(`uniform\\s+sampler2D\\s+${Z}\\b`))&&(J[Z]={value:re.texture});if(F.uniforms)for(const[Z,re]of Object.entries(F.uniforms))typeof re=="function"?(J[Z]={value:re()},Ce[Z]=re):J[Z]={value:re};const ze=Ki(a(this,C,"f"),{vertexShader:F.vert,fragmentShader:D,uniforms:J,renderingToBuffer:F.target!==void 0,glslVersion:F.glslVersion});j.push({pass:ze,uniforms:J,uniformGenerators:{...w,...Ce},target:F.target,persistent:F.persistent,float:F.float,size:F.size,backbuffer:F.target?M.get(F.target):void 0})}const R=Date.now()/1e3,I={type:h,element:t,isInViewport:!1,isInLogicalViewport:!1,width:n.right-n.left,height:n.bottom-n.top,passes:j,bufferTargets:A,startTime:R,enterTime:R,leaveTime:Number.NEGATIVE_INFINITY,release:e.release??Number.POSITIVE_INFINITY,isGif:v,isFullScreen:o,overflow:c,intersection:l,originalOpacity:m,srcTexture:u,zIndex:e.zIndex??0,backbuffer:y,autoCrop:P};a(this,T,"m",Rr).call(this,I,n,R),a(this,K,"f").push(I),a(this,K,"f").sort((_,F)=>_.zIndex-F.zIndex)}async updateElementEffects(t,e){const r=a(this,K,"f").find(f=>f.element===t);if(!r)throw new Error("[VFX-JS] updateElementEffects: element not registered");if(!r.chain)throw new Error("[VFX-JS] updateElementEffects: element is on the shader path; effect-only updates are not supported");const i=Array.isArray(e)?[...e]:[e],s=r.chain.effects,n=new Set(s),o=[];for(const f of i)if(!n.has(f)){if(a(this,Ue,"f").has(f))throw new Error("[VFX-JS] Effect instance already attached. Construct a new instance per `vfx.add()` / `postEffect`.");o.push(f)}await r.chain.replaceEffects(i);const c=new Set(i);for(const f of s)c.has(f)||a(this,Ue,"f").delete(f);for(const f of o)a(this,Ue,"f").add(f)}removeElement(t){const e=a(this,K,"f").findIndex(r=>r.element===t);if(e!==-1){const r=a(this,K,"f").splice(e,1)[0];if(r.chain)a(this,T,"m",dr).call(this,r.chain.effects),r.chain.dispose();else{for(const i of r.bufferTargets.values())i.dispose();for(const i of r.passes)i.pass.dispose(),i.backbuffer?.dispose();r.backbuffer?.dispose()}r.srcTexture.dispose(),t.style.setProperty("opacity",r.originalOpacity.toString())}}updateTextElement(t){const e=a(this,K,"f").findIndex(r=>r.element===t);return e!==-1?a(this,T,"m",hr).call(this,a(this,K,"f")[e]):Promise.resolve()}async updateImageElement(t){const e=a(this,K,"f").find(n=>n.element===t);if(!e||e.type!=="img"||e.isGif)return;const r=await Hr(t.src),i=e.srcTexture,s=new X(a(this,C,"f"),r);s.wrapS=i.wrapS,s.wrapT=i.wrapT,s.needsUpdate=!0,!e.chain&&e.passes.length>0&&(e.passes[0].uniforms.src.value=s),e.srcTexture=s,i.dispose()}updateCanvasElement(t){const e=a(this,K,"f").find(r=>r.element===t);if(e){const r=e.srcTexture,i=new X(a(this,C,"f"),t);i.wrapS=r.wrapS,i.wrapT=r.wrapT,i.needsUpdate=!0,!e.chain&&e.passes.length>0&&(e.passes[0].uniforms.src.value=i),e.srcTexture=i,r.dispose()}}updateHICTexture(t,e){const r=a(this,K,"f").find(s=>s.element===t);if(!r||r.type!=="hic")return;const i=r.srcTexture;if(i.source===e)i.needsUpdate=!0;else{const s=new X(a(this,C,"f"),e);s.wrapS=i.wrapS,s.wrapT=i.wrapT,s.needsUpdate=!0,!r.chain&&r.passes.length>0&&(r.passes[0].uniforms.src.value=s),r.srcTexture=s,i.dispose()}}get maxTextureSize(){return a(this,C,"f").maxTextureSize}isPlaying(){return a(this,Me,"f")!==void 0}play(){this.isPlaying()||k(this,Me,requestAnimationFrame(a(this,ur,"f")),"f")}stop(){a(this,Me,"f")!==void 0&&(cancelAnimationFrame(a(this,Me,"f")),k(this,Me,void 0,"f"))}render(){const t=Date.now()/1e3,e=a(this,De,"f");a(this,T,"m",Qi).call(this),e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,a(this,Fe,"f").width,a(this,Fe,"f").height),e.clear(e.COLOR_BUFFER_BIT);const r=a(this,te,"f").right-a(this,te,"f").left,i=a(this,te,"f").bottom-a(this,te,"f").top,s=lt(0,0,r,i),n=a(this,T,"m",ri).call(this);n&&(a(this,T,"m",os).call(this,r,i),a(this,O,"f")&&(e.bindFramebuffer(e.FRAMEBUFFER,a(this,O,"f").fbo),e.clear(e.COLOR_BUFFER_BIT),e.bindFramebuffer(e.FRAMEBUFFER,null)));for(const o of a(this,K,"f")){const c=o.element.getBoundingClientRect(),f=o.type==="text"?Jr(c):qr(c),l=a(this,T,"m",Rr).call(this,o,f,t);if(!l.isVisible)continue;if(o.chain){a(this,T,"m",ts).call(this,o,f,l,t);continue}const m=o.passes[0].uniforms;m.time.value=t-o.startTime,m.resolution.value.set((f.right-f.left)*a(this,x,"f"),(f.bottom-f.top)*a(this,x,"f")),m.mouse.value.set((a(this,_e,"f")+a(this,we,"f"))*a(this,x,"f"),(a(this,be,"f")+a(this,ye,"f"))*a(this,x,"f"));for(const w of o.passes)for(const[y,A]of Object.entries(w.uniformGenerators))w.uniforms[y].value=A();Mr.get(o.element)?.update(),(o.type==="video"||o.isGif)&&(m.src.value.needsUpdate=!0);const u=Nr(f,i,a(this,we,"f"),a(this,ye,"f")),h=Nr(l.rectWithOverflow,i,a(this,we,"f"),a(this,ye,"f"));o.backbuffer&&(o.passes[0].uniforms.backbuffer.value=o.backbuffer.texture);{const w=o.isFullScreen?s:h,y=Math.max(1,w.w*a(this,x,"f")),A=Math.max(1,w.h*a(this,x,"f")),M=Math.max(1,w.w),j=Math.max(1,w.h);for(let R=0;R<o.passes.length-1;R++){const I=o.passes[R];if(!I.size)if(I.backbuffer)I.backbuffer.resize(M,j);else{const _=o.bufferTargets.get(I.target);_&&(_.width!==y||_.height!==A)&&_.setSize(y,A)}}}const v=new Map;for(const w of o.passes)w.backbuffer&&w.target&&v.set(w.target,w.backbuffer.texture);let p=o.srcTexture;const b=a(this,_e,"f")+a(this,we,"f")-u.x,P=a(this,be,"f")+a(this,ye,"f")-u.y;for(let w=0;w<o.passes.length-1;w++){const y=o.passes[w],A=o.isFullScreen?s:h;y.uniforms.src.value=p;for(const[I,_]of v)y.uniforms[I]&&(y.uniforms[I].value=_);for(const[I,_]of Object.entries(y.uniformGenerators))y.uniforms[I]&&(y.uniforms[I].value=_());const M=y.size?y.size[0]:A.w*a(this,x,"f"),j=y.size?y.size[1]:A.h*a(this,x,"f"),R=y.size?lt(0,0,y.size[0],y.size[1]):lt(0,0,A.w,A.h);if(y.uniforms.resolution.value.set(M,j),y.uniforms.offset.value.set(0,0),y.uniforms.mouse.value.set(b/A.w*M,P/A.h*j),y.backbuffer)a(this,T,"m",ne).call(this,y.pass,y.backbuffer.target,R,y.uniforms,!0),y.backbuffer.swap(),p=y.backbuffer.texture;else{const I=o.bufferTargets.get(y.target);if(!I)continue;a(this,T,"m",ne).call(this,y.pass,I,R,y.uniforms,!0),p=I.texture}y.target&&v.set(y.target,p)}const E=o.passes[o.passes.length-1];E.uniforms.src.value=p,E.uniforms.resolution.value.set(c.width*a(this,x,"f"),c.height*a(this,x,"f")),E.uniforms.offset.value.set(u.x*a(this,x,"f"),u.y*a(this,x,"f")),E.uniforms.mouse.value.set((a(this,_e,"f")+a(this,we,"f"))*a(this,x,"f"),(a(this,be,"f")+a(this,ye,"f"))*a(this,x,"f"));for(const[w,y]of v)E.uniforms[w]&&(E.uniforms[w].value=y);for(const[w,y]of Object.entries(E.uniformGenerators))E.uniforms[w]&&(E.uniforms[w].value=y());o.backbuffer?(E.uniforms.backbuffer.value=o.backbuffer.texture,o.isFullScreen?(o.backbuffer.resize(r,i),a(this,T,"m",vr).call(this,o,u.x,u.y),a(this,T,"m",ne).call(this,E.pass,o.backbuffer.target,s,E.uniforms,!0),o.backbuffer.swap(),a(this,ae,"f").setUniforms(o.backbuffer.texture,a(this,x,"f"),s),a(this,T,"m",ne).call(this,a(this,ae,"f").pass,n&&a(this,O,"f")||null,s,a(this,ae,"f").uniforms,!1)):(o.backbuffer.resize(h.w,h.h),a(this,T,"m",vr).call(this,o,o.overflow.left,o.overflow.bottom),a(this,T,"m",ne).call(this,E.pass,o.backbuffer.target,o.backbuffer.getViewport(),E.uniforms,!0),o.backbuffer.swap(),a(this,ae,"f").setUniforms(o.backbuffer.texture,a(this,x,"f"),h),a(this,T,"m",ne).call(this,a(this,ae,"f").pass,n&&a(this,O,"f")||null,h,a(this,ae,"f").uniforms,!1))):(a(this,T,"m",vr).call(this,o,u.x,u.y),a(this,T,"m",ne).call(this,E.pass,n&&a(this,O,"f")||null,o.isFullScreen?s:h,E.uniforms,!1))}n&&a(this,O,"f")&&(a(this,se,"f")&&a(this,$e,"f")?a(this,T,"m",is).call(this,s,t):a(this,T,"m",ss).call(this,s,t))}};Ee=new WeakMap,Fe=new WeakMap,C=new WeakMap,De=new WeakMap,Ge=new WeakMap,dt=new WeakMap,ae=new WeakMap,oe=new WeakMap,O=new WeakMap,ft=new WeakMap,se=new WeakMap,$e=new WeakMap,Ue=new WeakMap,Mt=new WeakMap,cr=new WeakMap,At=new WeakMap,Me=new WeakMap,x=new WeakMap,K=new WeakMap,Vt=new WeakMap,te=new WeakMap,It=new WeakMap,Xe=new WeakMap,we=new WeakMap,ye=new WeakMap,_e=new WeakMap,be=new WeakMap,Ut=new WeakMap,kt=new WeakMap,lr=new WeakMap,ur=new WeakMap,T=new WeakSet,Qi=function(){if(typeof window>"u")return;const e=a(this,Fe,"f").ownerDocument,r=e.compatMode==="BackCompat"?e.body:e.documentElement,i=r.clientWidth,s=r.clientHeight,n=window.scrollX,o=window.scrollY;let c,f;if(a(this,Ee,"f").fixedCanvas)c=0,f=0;else if(a(this,Ee,"f").wrapper)c=i*a(this,Ee,"f").scrollPadding[0],f=s*a(this,Ee,"f").scrollPadding[1];else{const u=e.body.scrollWidth-(n+i),h=e.body.scrollHeight-(o+s);c=Fi(i*a(this,Ee,"f").scrollPadding[0],0,u),f=Fi(s*a(this,Ee,"f").scrollPadding[1],0,h)}const l=i+c*2,m=s+f*2;(l!==a(this,Xe,"f")[0]||m!==a(this,Xe,"f")[1])&&(a(this,Fe,"f").style.width=`${l}px`,a(this,Fe,"f").style.height=`${m}px`,a(this,C,"f").setSize(l,m,a(this,x,"f")),k(this,te,br({top:-f,left:-c,right:i+c,bottom:s+f}),"f"),k(this,It,br({top:0,left:0,right:i,bottom:s}),"f"),k(this,Xe,[l,m],"f"),k(this,we,c,"f"),k(this,ye,f,"f")),a(this,Ee,"f").fixedCanvas||a(this,Fe,"f").style.setProperty("transform",`translate(${n-c}px, ${o-f}px)`)},hr=async function(e){if(!a(this,Ut,"f").get(e.element)){a(this,Ut,"f").set(e.element,!0);try{const r=e.srcTexture,i=r.source instanceof OffscreenCanvas?r.source:void 0,s=await $r(e.element,e.originalOpacity,i,this.maxTextureSize);if(s.width===0||s.width===0)throw"omg";const n=new X(a(this,C,"f"),s);n.wrapS=r.wrapS,n.wrapT=r.wrapT,n.needsUpdate=!0,!e.chain&&e.passes.length>0&&(e.passes[0].uniforms.src.value=n),e.srcTexture=n,r.dispose()}catch(r){console.error(r)}a(this,Ut,"f").set(e.element,!1)}},Zi=async function(e,r,i,s){r.shader!==void 0&&console.warn("[VFX-JS] Both `shader` and `effect` specified; `effect` takes precedence."),r.overflow!==void 0&&console.warn("[VFX-JS] `overflow` is shader-path only and is ignored by the effect path. Use each effect's own `outputRect` (with `dims.canvasRect` for fullscreen) to control its dst rect.");const n=Array.isArray(i)?[...i]:[i];a(this,T,"m",Ir).call(this,n);const o=e.getBoundingClientRect(),c=ls(e)?Jr(o):qr(o),[f,l]=ns(r.overflow),m=fs(r.intersection),u=e.style.opacity===""?1:Number.parseFloat(e.style.opacity);let h,v,p=!1;if(e instanceof HTMLImageElement)if(v="img",p=!!e.src.match(/\.gif/i),p){const _=await qi.create(e.src,a(this,x,"f"));Mr.set(e,_),h=new X(a(this,C,"f"),_.getCanvas())}else{const _=await Hr(e.src);h=new X(a(this,C,"f"),_)}else if(e instanceof HTMLVideoElement)h=new X(a(this,C,"f"),e),v="video";else if(e instanceof HTMLCanvasElement)e.hasAttribute("layoutsubtree")&&s?(h=new X(a(this,C,"f"),s),v="hic"):(h=new X(a(this,C,"f"),e),v="canvas");else{const _=await $r(e,u,void 0,this.maxTextureSize);h=new X(a(this,C,"f"),_),v="text"}const[b,P]=cs(r.wrap);h.wrapS=b,h.wrapT=P,h.needsUpdate=!0;const E=r.autoCrop??!0;if(v!=="hic"){if(r.overlay!==!0)if(typeof r.overlay=="number")e.style.setProperty("opacity",r.overlay.toString());else{const _=v==="video"?"0.0001":"0";e.style.setProperty("opacity",_.toString())}}const w=Date.now()/1e3,y={type:v,element:e,isInViewport:!1,isInLogicalViewport:!1,width:c.right-c.left,height:c.bottom-c.top,passes:[],bufferTargets:new Map,startTime:w,enterTime:w,leaveTime:Number.NEGATIVE_INFINITY,release:r.release??Number.POSITIVE_INFINITY,isGif:p,isFullScreen:f,overflow:l,intersection:m,originalOpacity:u,srcTexture:h,zIndex:r.zIndex??0,backbuffer:void 0,autoCrop:E,effectLastRenderTime:w},A=_r(()=>y.srcTexture,()=>Pi(y.srcTexture,"w"),()=>Pi(y.srcTexture,"h")),M={},j={};if(r.uniforms)for(const[_,F]of Object.entries(r.uniforms))typeof F=="function"?(j[_]=F,M[_]=F()):M[_]=F;y.effectUniformGenerators=j,y.effectStaticUniforms=M;const R={autoCrop:E,glslVersion:r.glslVersion??"300 es"},I=new bi(a(this,C,"f"),a(this,Ge,"f"),a(this,x,"f"),n,R,A,!1,a(this,dt,"f"));try{await I.initAll()}catch(_){throw a(this,T,"m",dr).call(this,n),h.dispose(),e.style.setProperty("opacity",u.toString()),_}y.chain=I,a(this,T,"m",Rr).call(this,y,c,w),a(this,K,"f").push(y),a(this,K,"f").sort((_,F)=>_.zIndex-F.zIndex)},es=function(e){const r=i=>i.glslVersion===void 0&&e.glslVersion!==void 0?{...i,glslVersion:e.glslVersion}:i;return Array.isArray(e.shader)?e.shader.map(r):[r({frag:a(this,T,"m",Ur).call(this,e.shader||"uvGradient")})]},ts=function(e,r,i,s){const n=e.chain;if(!n)return;const o=a(this,x,"f");Mr.get(e.element)?.update(),(e.type==="video"||e.isGif)&&(e.srcTexture.needsUpdate=!0);const c={...e.effectStaticUniforms??{}};if(e.effectUniformGenerators)for(const[E,w]of Object.entries(e.effectUniformGenerators))c[E]=w();const f=a(this,te,"f").right-a(this,te,"f").left,l=a(this,te,"f").bottom-a(this,te,"f").top,m=Nr(r,l,a(this,we,"f"),a(this,ye,"f")),u=a(this,_e,"f")+a(this,we,"f")-m.x,h=a(this,be,"f")+a(this,ye,"f")-m.y,v=r.right-r.left,p=r.bottom-r.top,b=s-(e.effectLastRenderTime??s);e.effectLastRenderTime=s;const P=a(this,T,"m",ri).call(this)&&a(this,O,"f")?Hi(a(this,O,"f")):null;n.run({time:s-e.startTime,deltaTime:b,mouse:[u*o,h*o],mouseViewport:[a(this,_e,"f")*o,a(this,be,"f")*o],intersection:i.intersection,enterTime:s-e.enterTime,leaveTime:s-e.leaveTime,resolvedUniforms:c,canvasSize:[f,l],canvasBufferSize:[f*o,l*o],elementSize:[v,p],elementBufferSize:[v*o,p*o],elementRectOnCanvasPx:{x:m.x*o,y:m.y*o,w:m.w*o,h:m.h*o},finalTarget:P,isVisible:i.isVisible})},ri=function(){return a(this,oe,"f").length>0||a(this,se,"f")!==null&&a(this,$e,"f")},Ir=function(e){for(const r of e)if(a(this,Ue,"f").has(r))throw new Error("[VFX-JS] Effect instance already attached. Construct a new instance per `vfx.add()` / `postEffect`.");for(const r of e)a(this,Ue,"f").add(r)},dr=function(e){for(const r of e)a(this,Ue,"f").delete(r)},Ei=function(e){const r=e.hitTestPadBuffer,i=a(this,x,"f");return Nt({top:r.top/i,right:r.right/i,bottom:r.bottom/i,left:r.left/i})},Rr=function(e,r,i){const s=e.chain?a(this,T,"m",Ei).call(this,e.chain):e.overflow,n=Yr(r,s),o=e.isFullScreen||as(a(this,It,"f"),n),c=Yr(a(this,It,"f"),e.intersection.rootMargin),f=Qs(c,r),l=e.isFullScreen||ho(c,r,f,e.intersection.threshold);!e.isInLogicalViewport&&l&&(e.enterTime=i,e.leaveTime=Number.POSITIVE_INFINITY),e.isInLogicalViewport&&!l&&(e.leaveTime=i),e.isInViewport=o,e.isInLogicalViewport=l;const m=o&&i-e.leaveTime<=e.release;if(m&&!e.chain&&e.passes.length>0){const u=e.passes[0].uniforms;u.intersection.value=f,u.enterTime.value=i-e.enterTime,u.leaveTime.value=i-e.leaveTime}return{isVisible:m,intersection:f,rectWithOverflow:n}},Ur=function(e){return e in ai?ai[e]:e},ne=function(e,r,i,s,n){const o=a(this,De,"f");n&&r!==null&&r!==a(this,O,"f")&&(o.bindFramebuffer(o.FRAMEBUFFER,r.fbo),o.viewport(0,0,r.width,r.height),o.clear(o.COLOR_BUFFER_BIT));const c=s.viewport;c&&c.value instanceof Ht&&c.value.set(i.x*a(this,x,"f"),i.y*a(this,x,"f"),i.w*a(this,x,"f"),i.h*a(this,x,"f"));try{Ms(o,a(this,Ge,"f"),e,r,i,a(this,Xe,"f")[0],a(this,Xe,"f")[1],a(this,x,"f"))}catch(f){console.error(f)}},vr=function(e,r,i){const s=e.passes[0].uniforms.offset.value;s.x=r*a(this,x,"f"),s.y=i*a(this,x,"f")},rs=function(e){const r=e.length===1&&!("frag"in e[0])?e[0]:null;if(r&&r.effect!==void 0){a(this,T,"m",Ti).call(this,r,r.effect);return}const i=[],s=[];for(const o of e)"frag"in o&&s.push(o);for(let o=0;o<s.length-1;o++)s[o].target||(s[o]={...s[o],target:`pass${o}`});for(const o of e){let c,f,l;if("frag"in o)c=o.frag,f=new xi(a(this,C,"f"),c,o.uniforms,o.persistent??!1,o.float??!1,o.size,o.target!==void 0,o.glslVersion),l=o.target;else{if(o.shader===void 0)throw new Error("VFXPostEffect requires `shader` (the `effect` path is not implemented yet).");c=a(this,T,"m",Ur).call(this,o.shader),f=new xi(a(this,C,"f"),c,o.uniforms,o.persistent??!1,o.float??!1,void 0,!1,o.glslVersion),o.persistent&&f.registerBufferUniform("backbuffer"),l=void 0}i.push(c);const m={};if(o.uniforms)for(const[u,h]of Object.entries(o.uniforms))typeof h=="function"&&(m[u]=h);a(this,oe,"f").push({pass:f,target:l,generators:m})}for(const o of s)o.target&&a(this,ft,"f").set(o.target,void 0);const n=a(this,oe,"f").map(o=>o.target).filter(o=>o!==void 0);for(let o=0;o<a(this,oe,"f").length;o++)for(const c of n)i[o].match(new RegExp(`uniform\\s+sampler2D\\s+${c}\\b`))&&a(this,oe,"f")[o].pass.registerBufferUniform(c)},Ti=function(e,r){e.shader!==void 0&&console.warn("[VFX-JS] Both `shader` and `effect` specified on post-effect; `effect` takes precedence.");const i=Array.isArray(r)?[...r]:[r];a(this,T,"m",Ir).call(this,i);const s=_r(()=>{const c=a(this,O,"f");if(!c)throw new Error("[VFX-JS] post-effect chain active without target");return c.texture},()=>a(this,O,"f")?.width??0,()=>a(this,O,"f")?.height??0),n={autoCrop:!0,glslVersion:e.glslVersion??"300 es"},o=new bi(a(this,C,"f"),a(this,Ge,"f"),a(this,x,"f"),i,n,s,!0,a(this,dt,"f"));if(e.uniforms)for(const[c,f]of Object.entries(e.uniforms))typeof f=="function"?(a(this,cr,"f")[c]=f,a(this,Mt,"f")[c]=f()):a(this,Mt,"f")[c]=f;k(this,se,o,"f"),k(this,At,Date.now()/1e3,"f"),o.initAll().then(()=>{a(this,se,"f")===o&&k(this,$e,!0,"f")}).catch(c=>{console.error("[VFX-JS] Post-effect init failed; post-effect disabled:",c),a(this,se,"f")===o&&(a(this,T,"m",dr).call(this,a(this,se,"f").effects),a(this,se,"f").dispose(),k(this,se,null,"f"),k(this,$e,!1,"f"))})},is=function(e,r){const i=a(this,se,"f");if(!i)return;const s=a(this,x,"f"),n={...a(this,Mt,"f")};for(const[h,v]of Object.entries(a(this,cr,"f")))n[h]=v();const o=a(this,te,"f").right-a(this,te,"f").left,c=a(this,te,"f").bottom-a(this,te,"f").top,f=r-a(this,At,"f");k(this,At,r,"f");const l=[o,c],m=[o*s,c*s],u={x:e.x*s,y:e.y*s,w:e.w*s,h:e.h*s};i.run({time:r-a(this,Vt,"f"),deltaTime:f,mouse:[a(this,_e,"f")*s,a(this,be,"f")*s],mouseViewport:[a(this,_e,"f")*s,a(this,be,"f")*s],intersection:1,enterTime:0,leaveTime:0,resolvedUniforms:n,canvasSize:l,canvasBufferSize:m,elementSize:l,elementBufferSize:m,elementRectOnCanvasPx:u,finalTarget:null,isVisible:!0})},ss=function(e,r){if(!a(this,O,"f"))return;let i=a(this,O,"f").texture;const s=new Map;for(const{pass:n,target:o}of a(this,oe,"f"))o&&n.backbuffer&&s.set(o,n.backbuffer.texture);for(let n=0;n<a(this,oe,"f").length;n++){const{pass:o,target:c,generators:f}=a(this,oe,"f")[n],l=n===a(this,oe,"f").length-1,m=a(this,_e,"f")+a(this,we,"f"),u=a(this,be,"f")+a(this,ye,"f"),h=o.size;if(h){const[v,p]=h;o.uniforms.src.value=i,o.uniforms.resolution.value.set(v,p),o.uniforms.offset.value.set(0,0),o.uniforms.time.value=r-a(this,Vt,"f"),o.uniforms.mouse.value.set(m/e.w*v,u/e.h*p)}else o.setUniforms(i,a(this,x,"f"),e,r-a(this,Vt,"f"),m,u);o.uniforms.passIndex.value=n,o.updateCustomUniforms(f);for(const[v,p]of s){const b=o.uniforms[v];b&&(b.value=p)}if(l)o.backbuffer?(o.uniforms.backbuffer&&(o.uniforms.backbuffer.value=o.backbuffer.texture),a(this,T,"m",ne).call(this,o.pass,o.backbuffer.target,e,o.uniforms,!0),o.backbuffer.swap(),a(this,ae,"f").setUniforms(o.backbuffer.texture,a(this,x,"f"),e),a(this,T,"m",ne).call(this,a(this,ae,"f").pass,null,e,a(this,ae,"f").uniforms,!1)):a(this,T,"m",ne).call(this,o.pass,null,e,o.uniforms,!1);else if(o.backbuffer){o.uniforms.backbuffer&&(o.uniforms.backbuffer.value=o.backbuffer.texture);const v=h?lt(0,0,h[0]/a(this,x,"f"),h[1]/a(this,x,"f")):e;a(this,T,"m",ne).call(this,o.pass,o.backbuffer.target,v,o.uniforms,!0),o.backbuffer.swap(),i=o.backbuffer.texture,c&&s.set(c,o.backbuffer.texture)}else{const v=c??`postEffect${n}`;let p=a(this,ft,"f").get(v);const b=h?h[0]:e.w*a(this,x,"f"),P=h?h[1]:e.h*a(this,x,"f");(!p||p.width!==b||p.height!==P)&&(p?.dispose(),p=ti(a(this,C,"f"),b,P,{float:o.float}),a(this,ft,"f").set(v,p));const E=h?lt(0,0,h[0]/a(this,x,"f"),h[1]/a(this,x,"f")):e;a(this,T,"m",ne).call(this,o.pass,p,E,o.uniforms,!0),i=p.texture,c&&s.set(c,p.texture)}}},os=function(e,r){const i=e*a(this,x,"f"),s=r*a(this,x,"f");(!a(this,O,"f")||a(this,O,"f").width!==i||a(this,O,"f").height!==s)&&(a(this,O,"f")?.dispose(),k(this,O,ti(a(this,C,"f"),i,s),"f"));for(const{pass:n}of a(this,oe,"f"))n.persistent&&!n.backbuffer?n.initializeBackbuffer(a(this,C,"f"),e,r,a(this,x,"f")):n.backbuffer&&n.resizeBackbuffer(e,r)};function as(t,e){return e.left<=t.right&&e.right>=t.left&&e.top<=t.bottom&&e.bottom>=t.top}function ho(t,e,r,i){return i===0?as(t,e):r>=i}function ns(t){return t===!0?[!0,wi]:t===void 0?[!1,wi]:[!1,Nt(t)]}function fs(t){return{threshold:t?.threshold??0,rootMargin:Nt(t?.rootMargin??0)}}function Pi(t,e){const r=t.source;if(!r)return 0;if(typeof HTMLImageElement<"u"&&r instanceof HTMLImageElement)return e==="w"?r.naturalWidth:r.naturalHeight;if(typeof HTMLVideoElement<"u"&&r instanceof HTMLVideoElement)return e==="w"?r.videoWidth:r.videoHeight;const i=r;return e==="w"?i.width:i.height}function kr(t){return t==="repeat"?"repeat":t==="mirror"?"mirror":"clamp"}function cs(t){if(!t)return["clamp","clamp"];if(Array.isArray(t))return[kr(t[0]),kr(t[1])];const e=kr(t);return[e,e]}function Fi(t,e,r){return Math.max(e,Math.min(r,t))}function ls(t){return!(t instanceof HTMLImageElement||t instanceof HTMLVideoElement||t instanceof HTMLCanvasElement)}function uo(){try{const t=document.createElement("canvas");return(t.getContext("webgl2")||t.getContext("webgl"))!==null}catch{return!1}}var Si=function(t,e,r,i,s){if(i==="m")throw new TypeError("Private method is not writable");if(i==="a"&&!s)throw new TypeError("Private accessor was defined without a setter");if(typeof e=="function"?t!==e||!s:!e.has(t))throw new TypeError("Cannot write private member to an object whose class did not declare it");return i==="a"?s.call(t,r):s?s.value=r:e.set(t,r),r},S=function(t,e,r,i){if(r==="a"&&!i)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!i:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return r==="m"?i:r==="a"?i.call(t):i?i.value:e.get(t)},tt,U,pr,xe,hs,us,ds,vs;function vo(){if(typeof window>"u")throw"Cannot find 'window'. VFX-JS only runs on the browser.";if(typeof document>"u")throw"Cannot find 'document'. VFX-JS only runs on the browser."}function po(t){return{position:t?"fixed":"absolute",top:0,left:0,width:"0px",height:"0px","z-index":9999,"pointer-events":"none"}}var go=class ps{static init(e){try{return new ps(e)}catch{return null}}constructor(e={}){if(tt.add(this),U.set(this,void 0),pr.set(this,void 0),xe.set(this,new Map),vo(),!uo())throw new Error("[VFX-JS] WebGL is not available in this environment.");const r=Fs(e),i=document.createElement("canvas"),s=po(r.fixedCanvas);for(const[n,o]of Object.entries(s))i.style.setProperty(n,o.toString());r.zIndex!==void 0&&i.style.setProperty("z-index",r.zIndex.toString()),(r.wrapper??document.body).appendChild(i),Si(this,pr,i,"f"),Si(this,U,new lo(r,i),"f"),r.autoplay&&S(this,U,"f").play()}async add(e,r,i){e instanceof HTMLImageElement?await S(this,tt,"m",hs).call(this,e,r):e instanceof HTMLVideoElement?await S(this,tt,"m",us).call(this,e,r):e instanceof HTMLCanvasElement?e.hasAttribute("layoutsubtree")&&i?await S(this,U,"f").addElement(e,r,i):await S(this,tt,"m",ds).call(this,e,r):await S(this,tt,"m",vs).call(this,e,r)}updateHICTexture(e,r){S(this,U,"f").updateHICTexture(e,r)}get maxTextureSize(){return S(this,U,"f").maxTextureSize}async addHTML(e,r){if(!Ps())return console.warn("html-in-canvas not supported, falling back to dom-to-canvas"),this.add(e,r);r.overlay!==void 0&&console.warn("addHTML does not support overlay mode (layoutsubtree hides children). Ignoring overlay option.");const{overlay:i,...s}=r;let n=S(this,xe,"f").get(e);n&&S(this,U,"f").removeElement(n);const{canvas:o,initialCapture:c}=await Ts(e,{onCapture:f=>{S(this,U,"f").updateHICTexture(o,f)},maxSize:S(this,U,"f").maxTextureSize});n=o,S(this,xe,"f").set(e,n),await S(this,U,"f").addElement(n,s,c)}remove(e){const r=S(this,xe,"f").get(e);r?(ni(r,e),S(this,xe,"f").delete(e),S(this,U,"f").removeElement(r)):S(this,U,"f").removeElement(e)}updateEffects(e,r){const i=S(this,xe,"f").get(e)??e;return S(this,U,"f").updateElementEffects(i,r)}async update(e){const r=S(this,xe,"f").get(e);if(r){r.requestPaint();return}if(e instanceof HTMLImageElement)return S(this,U,"f").updateImageElement(e);if(e instanceof HTMLCanvasElement){S(this,U,"f").updateCanvasElement(e);return}else return S(this,U,"f").updateTextElement(e)}play(){S(this,U,"f").play()}stop(){S(this,U,"f").stop()}render(){S(this,U,"f").render()}destroy(){for(const[e,r]of S(this,xe,"f"))ni(r,e);S(this,xe,"f").clear(),S(this,U,"f").destroy(),S(this,pr,"f").remove()}};U=new WeakMap,pr=new WeakMap,xe=new WeakMap,tt=new WeakSet,hs=function(e,r){return e.complete?S(this,U,"f").addElement(e,r):new Promise(i=>{e.addEventListener("load",()=>{S(this,U,"f").addElement(e,r),i()},{once:!0})})},us=function(e,r){return e.readyState>=3?S(this,U,"f").addElement(e,r):new Promise(i=>{e.addEventListener("canplay",()=>{S(this,U,"f").addElement(e,r),i()},{once:!0})})},ds=function(e,r){return S(this,U,"f").addElement(e,r)},vs=function(e,r){return S(this,U,"f").addElement(e,r)};export{Ci as COPY_FRAGMENT_SHADER,ms as DEFAULT_VERTEX_SHADER,mo as DEFAULT_VERTEX_SHADER_100,go as VFX,xs as setupCapture,ai as shaders,Ps as supportsHtmlInCanvas,Es as teardownCapture};
