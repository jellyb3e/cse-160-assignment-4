// ColoredPoint.js (c) 2012 matsuda
// Vertex shader program
var VSHADER_SOURCE = `
  precision mediump float;
  attribute vec4 a_Position;
  attribute vec4 a_Normal;
  attribute vec2 a_UV;

  varying vec2 v_UV;
  varying vec3 v_Position;
  varying vec3 v_Normal;

  uniform mat4 u_ModelMatrix;
  uniform mat4 u_ViewMatrix;
  uniform mat4 u_ProjectionMatrix;
  uniform mat4 u_NormalMatrix;

  void main() {
    gl_Position = u_ProjectionMatrix * u_ViewMatrix * u_ModelMatrix * a_Position;
    v_UV = a_UV;
    v_Position = vec3(u_ModelMatrix * a_Position);
    v_Normal = normalize(vec3(u_NormalMatrix * a_Normal));
  }`;

// Fragment shader program
var FSHADER_SOURCE = `
  precision mediump float;

  varying vec2 v_UV;
  varying vec3 v_Position;
  varying vec3 v_Normal;

  uniform vec3 u_lightPos;
  uniform vec3 u_cameraPos;
  uniform vec4 u_FragColor;
  uniform sampler2D u_Sampler0;
  uniform sampler2D u_Sampler1;
  uniform int u_TexN;
  uniform int u_CurrTex;
  uniform bool u_Shine;
  uniform bool u_lightOn;
  uniform bool u_spotOn;

  uniform vec3 u_spotPos;
  uniform vec3 u_spotDirection;
  uniform float u_spotCosCutoff;
  uniform float u_spotExponent;

  void main() {
    if (u_TexN == -3) {
      gl_FragColor = vec4((v_Normal + 1.0)/2.0, 1.0);
    } else if (u_TexN == -2) {
      gl_FragColor = u_FragColor;
    } else if (u_TexN == -1) {
      gl_FragColor = vec4(v_UV,1.0,1.0);
    } else if (u_TexN == 0) {
      if (u_CurrTex == 0) {
        gl_FragColor = texture2D(u_Sampler0, v_UV);
      } else {
        gl_FragColor = texture2D(u_Sampler1, v_UV);
      }
    } else {
      gl_FragColor = vec4(1,.2,.2,1);
    }

    // REGULA LIGHT
    vec3 lightVector = u_lightPos - v_Position;
    vec3 L = normalize(lightVector);
    vec3 N = normalize(v_Normal);
    float nDotL = max(dot(N, L), 0.0);

    vec3 R = reflect(-L, N);
    vec3 E = normalize(u_cameraPos - v_Position);

    float specular = 0.0;
    if (u_Shine) {
      specular = pow(max(dot(E, R), 0.0), 10.0);
    }

    vec3 diffuse = vec3(gl_FragColor) * nDotL * 0.7;
    vec3 ambient = vec3(gl_FragColor) * 0.3;

    vec3 pointLightColor = ambient + diffuse + vec3(specular);

    // SPOTLIGHT
    vec3 spotVector = u_spotPos - v_Position;
    vec3 Ls = normalize(spotVector);

    vec3 D = normalize(-u_spotDirection);
    float spotCosine = dot(D, Ls);

    float spotFactor = 0.0;
    if (spotCosine >= u_spotCosCutoff) {
      spotFactor = pow(spotCosine, u_spotExponent);
    }

    float nDotLs = max(dot(N, Ls), 0.0);
    vec3 spotDiffuse = vec3(gl_FragColor) * nDotLs * spotFactor;

    if (!u_lightOn && !u_spotOn) {
      return;
    }

    vec4 finalColor;
    if (u_lightOn) {
      finalColor = finalColor + vec4(pointLightColor, 1.0);
    }
    if (u_spotOn) {
      finalColor = finalColor + vec4(spotDiffuse, 1.0);
    }
    gl_FragColor = finalColor;
  }`;

// global variables
let collected = 0;
let total_sheep = 4;
let dirty = true;

let gl;
let canvas;
let a_Position;
let a_Normal;
let a_UV;
let u_FragColor;
let u_lightPos;
let u_cameraPos;
let u_ModelMatrix;
let u_ProjectionMatrix;
let u_NormalMatrix;
let u_ViewMatrix;
let u_Sampler0;
let u_Sampler1;
let u_CurrTex;
let u_TexN;
let u_Shine;
let u_lightOn;
let u_spotOn;
let u_spotPos;
let u_spotDirection;
let u_spotCosCutoff;
let u_spotExponent;

let g_normalOn = false;
let g_lightOn = true;
let g_spotOn = true;
let g_lightPos = [0,1,2];
let g_cubeAng = 0;
let g_startTime = performance.now();
let g_seconds = 0;
const g_zoom = .3;
let g_viewMat;
let g_projMat;

const g_camera = new Camera();
const g_map = [
  [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,3,3,3,3,3,3,3,3,3,3,3,3,0,0,3,3,3,3,3,3,3,3,3,3,3,3,0,0,4],
  [4,0,0,3,0,0,0,8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,4],
  [4,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,1,1,1,1,1,1,1,1,0,0,1,1,1,1,1,1,1,1,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,2,2,2,2,2,2,0,0,2,2,2,2,2,2,0,0,1,0,0,3,0,0,4],
  [4,0,8,3,0,0,1,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,2,0,0,0,0,0,0,0,0,0,9,0,0,2,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,1,0,0,3,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,3,0,0,1,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,2,2,2,2,2,2,0,0,2,2,2,2,2,2,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,1,1,1,1,1,1,1,1,1,0,0,1,1,1,1,1,1,1,1,1,0,0,3,0,0,4],
  [4,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8,0,0,0,3,0,0,4],
  [4,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,4],
  [4,0,0,3,3,3,3,3,3,3,3,3,3,3,3,0,0,3,3,3,3,3,3,3,3,3,3,3,3,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4]
];
const g_mapSize = g_map[0].length;
const g_mapOffset = g_mapSize/2;
const sensitivity = 0.2;

let cube;
let sphere;
let grass;
let cylinder;
let m_body;
let m_parent;
let teapot;

function main() {
  setupWebGL();
  connectVariablesToGLSL();
  addActionsForHtmlUI();
  initTextures();
  createGeometries();

  // Specify the color for clearing <canvas>
  gl.clearColor(0.55, 0.67, 0.71, 1.0);

  requestAnimationFrame(tick1);
}

function setupWebGL() {
  // Retrieve <canvas> element
  canvas = document.getElementById('webgl');

  // Get the rendering context for WebGL
  gl = canvas.getContext("webgl", { preserveDrawingBuffer: true});
  if (!gl) {
    console.log('Failed to get the rendering context for WebGL');
    return;
  }

  gl.enable(gl.DEPTH_TEST);
} 

function connectVariablesToGLSL() {
  // Initialize shaders
  if (!initShaders(gl, VSHADER_SOURCE, FSHADER_SOURCE)) {
    console.log('Failed to intialize shaders.');
    return;
  }

  // Get the storage location of a_Position
  a_Position = gl.getAttribLocation(gl.program, 'a_Position');
  if (a_Position < 0) {
    console.log('Failed to get the storage location of a_Position');
    return;
  }

  // Get the storage location of a_Normal
  a_Normal = gl.getAttribLocation(gl.program, 'a_Normal');
  if (a_Normal < 0) {
    console.log('Failed to get the storage location of a_Normal');
    return;
  }

  // Get the storage location of a_UV
  a_UV = gl.getAttribLocation(gl.program, 'a_UV');
  if (a_UV < 0) {
    console.log('Failed to get the storage location of a_UV');
    return;
  }

  // Get the storage location of u_FragColor
  u_FragColor = gl.getUniformLocation(gl.program, 'u_FragColor');
  if (!u_FragColor) {
    console.log('Failed to get the storage location of u_FragColor');
    return;
  }

  u_lightPos = gl.getUniformLocation(gl.program, 'u_lightPos');
  if (!u_lightPos) {
    console.log('Failed to get the storage location of u_lightPos');
    return;
  }

  u_cameraPos = gl.getUniformLocation(gl.program, 'u_cameraPos');
  if (!u_cameraPos) {
    console.log('Failed to get the storage location of u_cameraPos');
    return;
  }

  // Get the storage location of u_ModelMatrix
  u_ModelMatrix = gl.getUniformLocation(gl.program, 'u_ModelMatrix');
  if (!u_ModelMatrix) {
    console.log('Failed to get the storage location of u_ModelMatrix');
    return;
  }

  // Get the storage location of u_ViewMatrix
  u_ViewMatrix = gl.getUniformLocation(gl.program, 'u_ViewMatrix');
  if (!u_ViewMatrix) {
    console.log('Failed to get the storage location of u_ViewMatrix');
    return;
  }

  // Get the storage location of u_ProjectionMatrix
  u_ProjectionMatrix = gl.getUniformLocation(gl.program, 'u_ProjectionMatrix');
  if (!u_ProjectionMatrix) {
    console.log('Failed to get the storage location of u_ProjectionMatrix');
    return;
  }

  // Get the storage location of u_NormalMatrix
  u_NormalMatrix = gl.getUniformLocation(gl.program, 'u_NormalMatrix');
  if (!u_NormalMatrix) {
    console.log('Failed to get the storage location of u_NormalMatrix');
    return;
  }

  // Get the storage location of u_TexN
  u_TexN = gl.getUniformLocation(gl.program, 'u_TexN');
  if (!u_TexN) {
    console.log('Failed to get the storage location of u_TexN');
    return;
  }

  u_Sampler0 = gl.getUniformLocation(gl.program, 'u_Sampler0');
  if (!u_Sampler0) {
    console.log("Failed to get the storage location of u_Sampler0");
    return;
  }

  u_Sampler1 = gl.getUniformLocation(gl.program, 'u_Sampler1');
  if (!u_Sampler1) {
    console.log("Failed to get the storage location of u_Sampler1");
    return;
  }

  u_CurrTex = gl.getUniformLocation(gl.program, 'u_CurrTex');
  if (!u_CurrTex) {
    console.log("Failed to get the storage location of u_CurrTex");
    return;
  }

  u_Shine = gl.getUniformLocation(gl.program, 'u_Shine');
  if (!u_Shine) {
    console.log('Failed to get the storage location of u_Shine');
    return;
  }

  u_lightOn = gl.getUniformLocation(gl.program, 'u_lightOn');
  if (!u_lightOn) {
    console.log('Failed to get the storage location of u_lightOn');
    return;
  }

  u_spotOn = gl.getUniformLocation(gl.program, 'u_spotOn');
  if (!u_spotOn) {
    console.log('Failed to get the storage location of u_spotOn');
    return;
  }

  u_spotPos = gl.getUniformLocation(gl.program, 'u_spotPos');
  if (!u_spotPos) {
    console.log('Failed to get the storage location of u_spotPos');
    return;
  }

  u_spotDirection = gl.getUniformLocation(gl.program, 'u_spotDirection');
  if (!u_spotDirection) {
    console.log('Failed to get the storage location of u_spotDirection');
    return;
  }

  u_spotCosCutoff = gl.getUniformLocation(gl.program, 'u_spotCosCutoff');
  if (!u_spotCosCutoff) {
    console.log('Failed to get the storage location of u_spotCosCutoff');
    return;
  }

  u_spotExponent = gl.getUniformLocation(gl.program, 'u_spotExponent');
  if (!u_spotExponent) {
    console.log('Failed to get the storage location of u_spotExponent');
    return;
  }

  const identityM = new Matrix4();
  g_projMat = new Matrix4();
  g_viewMat = new Matrix4();
  gl.uniformMatrix4fv(u_ModelMatrix,false,identityM.elements);
  g_projMat.setPerspective(50, canvas.width/canvas.height, .1, 100);
  gl.uniformMatrix4fv(u_ProjectionMatrix,false,g_projMat.elements);
}

function convertCoordinatesEventToGL(ev) {
  var x = ev.clientX; // x coordinate of a mouse pointer
  var y = ev.clientY; // y coordinate of a mouse pointer
  var rect = ev.target.getBoundingClientRect();

  x = ((x - rect.left) - canvas.width/2)/(canvas.width/2);
  y = (canvas.height/2 - (y - rect.top))/(canvas.height/2);

  return([x,y]);
}

function addActionsForHtmlUI() {
  document.onkeydown = keydown;

  document.getElementById("toggleNormal").onclick = () => {
    g_normalOn = !g_normalOn;
    dirty = true;
  };

  document.getElementById("toggleLight").onclick = () => {
    g_lightOn = !g_lightOn;
    dirty = true;
  };

  document.getElementById("toggleSpot").onclick = () => {
    g_spotOn = !g_spotOn;
    dirty = true;
  };

  canvas.addEventListener("click", () => {
    canvas.requestPointerLock();
  });

  canvas.addEventListener("mousemove", (ev) => {
    if (document.pointerLockElement != canvas) return;

    g_camera.panX(ev.movementX * sensitivity);
    g_camera.panY(ev.movementY * sensitivity);

    dirty = true;
  });

  canvas.addEventListener("mousedown", (ev) => {
    if (ev.buttons != 1) return;
    tryDeleteBlock();
  });

  document.getElementById("lightSliderX").addEventListener("input", (ev) => {
    g_lightPos[0] = ev.currentTarget.value/100;
    dirty = true;
  });
  document.getElementById("lightSliderY").addEventListener("input", (ev) => {
    g_lightPos[1] = ev.currentTarget.value/100;
    console.log(g_lightPos[1]);
    dirty = true;
  });
  document.getElementById("lightSliderZ").addEventListener("input", (ev) => {
    g_lightPos[2] = ev.currentTarget.value/100;
    dirty = true;
  });
}

function createGeometries() {
  cube = new Cube(0, true, false);
  sphere = new Sphere(0,false, true);
  grass = new Cube(1, false, false);
  teapot = new Model("teapot.obj", true);
  m_body = new Matrix4();
  m_parent = new Matrix4();
}

function doStuff() {
  g_viewMat.setLookAt(
    ...g_camera.eye.elements,
    ...g_camera.at.elements,
    ...g_camera.up.elements
  );
  gl.uniformMatrix4fv(u_ViewMatrix,false,g_viewMat.elements);
  gl.uniform3f(u_lightPos, ...g_lightPos);
  createSpotlight([-5,1,0],[0,-1,1], 40, 100);
  gl.uniform3f(u_cameraPos, ...g_camera.eye.elements);
  gl.uniform1i(u_lightOn, g_lightOn);
  gl.uniform1i(u_spotOn, g_spotOn);

  // Clear <canvas>
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  
  teapot.color = [0.6, 0.3, 0.1, 1];
  teapot.matrix.setTranslate(-5,-.75,2);
  teapot.matrix.rotate(-45,0,1,0);
  teapot.matrix.scale(.15,.15,.15);
  teapot.render();

  // floor
  cube.texN = -2;
  cube.color = [91/255,139/255,50/255, 1.0];
  cube.matrix.translate(0,-.75,0);
  cube.matrix.scale(32,0,32);
  cube.render();
  cube.matrix.setIdentity();

  /*
  // test sphere
  sphere.texN = 0;
  sphere.render();
  sphere.matrix.setIdentity();
  */

  // test cube
  cube.texN = 0;
  cube.matrix.translate(2,.25,0);
  cube.matrix.rotate(g_cubeAng,0,1,0);
  cube.normalMatrix.setInverseOf(cube.matrix).transpose();
  cube.render();
  cube.matrix.setIdentity();

  // light object
  sphere.texN = -2;
  sphere.color = [1,1,0,1];
  sphere.matrix.translate(...g_lightPos);
  sphere.matrix.scale(-1,-1,-1);
  sphere.render();
  sphere.matrix.setIdentity();

  // sky
  cube.texN = -1;
  cube.matrix.translate(0,-25,0);
  cube.matrix.scale(-50,-50,-50);
  cube.render();
  cube.matrix.setIdentity();

  drawMap();
  dirty = false;
}

function sendTextToHTML(text,htmlID) {
  const htmlEl = document.getElementById(htmlID);
  if (!htmlEl) {
    console.log("Failed to get " + htmlID + " from HTML");
    return;
  }
  htmlEl.innerHTML = text;
}

function tick1() {
  let now = performance.now();
  let delta = (now - g_startTime) / 1000.0;
  g_startTime = now;
  g_seconds += delta;

  animate();
  if (dirty) doStuff();

  sendTextToHTML("ms: " + (delta * 1000).toFixed(2) + " fps: " + (1 / delta).toFixed(1), "perf-stats");
  requestAnimationFrame(tick1);
}

function initTextures() {
  const image0 = new Image();
  if (!image0) {
    console.log("Failed to create image object");
    return false;
  }
  image0.onload = () => {sendTextureToTextureN(image0, 0);}
  image0.src = 'dirt.png';

  const image1 = new Image();
  if (!image1) {
    console.log("Failed to create image object");
    return false;
  }
  image1.onload = () => {sendTextureToTextureN(image1, 1);}
  image1.src = 'grass.jpg';

  return true;
}

function sendTextureToTextureN(image, n) {
  const texture = gl.createTexture();
  if (!texture) {
    console.log("Failed to create texture object");
    return false;
  }

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
  gl.activeTexture(n == 0 ? gl.TEXTURE0 : gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);

  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  if (pow2(image.width) && pow2(image.height)) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }


  gl.uniform1i(n == 0 ? u_Sampler0 : u_Sampler1, n);
  console.log(`Finished loading texture ${n}`);
}

function keydown(ev) {
  switch(ev.key) {
    case "d":
      g_camera.moveRight();
      dirty = true;
      break;
    case "a":
      g_camera.moveLeft();
      dirty = true;
      break;
    case "w":
      g_camera.moveForward();
      dirty = true;
      break;
    case "s":
      g_camera.moveBack();
      dirty = true;
      break;
    case "q":
      g_camera.panLeft();
      dirty = true;
      break;
    case "e":
      g_camera.panRight();
      dirty = true;
      break;
    default:
      console.log("what the bombo");
      return;
  }
}

function drawMap() {
  cube.texN = 0;
  for (let x = 0; x < g_mapSize; x++) {
    for (let y = 0; y < g_mapSize; y++) {
      let wall_height = g_map[x][y];

      if (wall_height == 9) {
        // draw parent
        drawSheep(x,y,.5,2.5);
        cube.texN = 0;
        continue;
      }
      else if (wall_height == 8) { 
        // draw babty
        drawSheep(x,y);
        cube.texN = 0;
        continue;
      }

      for (let h = 0; h < wall_height; h++) {
        const shape = (h == wall_height-1) ? grass : cube;
        shape.matrix.translate(x-g_mapOffset,h+.25,y-g_mapOffset);
        shape.render();
        shape.matrix.setIdentity();
      }
    }
  }
}

function pow2(n) {
  return (n & (n - 1)) == 0;
}

function tryDeleteBlock() {
  const coords = g_camera.getForwardBlockCoords();
  if (coordsInMap(coords)) {
    dirty = true;
    if (g_map[coords[0]][coords[2]] == 8) {
      collected++;
      g_map[coords[0]][coords[2]] = 0;
    } else if (g_map[coords[0]][coords[2]] == 9) {
      if (allCollected()) {
        g_map[coords[0]][coords[2]] = 0;
      }
    } else if (g_map[coords[0]][coords[2]] > 0) {
      g_map[coords[0]][coords[2]]--;
    } else {
      dirty = false;
    }
  }
}

function coordsInMap(coords) {
  return coords[0] >= 0 && coords[2] >= 0 && coords[0] < g_mapSize && coords[2] < g_mapSize;
}

function drawSheep(x,z,scale = 0,y = .5) {
  cube.texN = -2;
  //#region BODY
  cube.color = [1.0,1.0,1.0,1.0];
  cube.matrix.translate(x-g_mapOffset,y,z-g_mapOffset);
  cube.matrix.rotate(-135,0,1,0);
  cube.matrix.scale(g_zoom + scale,g_zoom + scale,g_zoom + scale);
  m_body.set(cube.matrix);
  cube.matrix.scale(1.0,.75,.75);
  cube.render();
  //#endregion

  //#region BACK LEFT LEG
  // bl leg segment 1
  let length = 1.6/3;
  cube.color = [1,1,1,1];
  cube.matrix.set(m_body);
  cube.matrix.translate(.4,-.65,-.2);
  cube.matrix.rotate(-30,0,0,1);
  m_parent.set(cube.matrix);
  cube.matrix.scale(.2,length,.2);
  cube.render();

  // bl leg segment 2
  cube.color = [0,0,0,1];
  cube.matrix.set(m_parent);
  cube.matrix.translate(0,-(length-.055),.0001);
  cube.matrix.rotate(70,0,0,1);
  m_parent.set(cube.matrix);
  length = .9;
  cube.matrix.scale(.15,length,.15);
  cube.render();

  // bl leg segment 3
  cube.color = [0,0,0,1];
  cube.matrix.set(m_parent);
  cube.matrix.translate(0,-(length-.055),.0001);
  cube.matrix.rotate(-45,0,0,1);
  m_parent.set(cube.matrix);
  length = 2.15;
  cube.matrix.scale(.15,length,.15);
  cube.render();

  // bl leg segment 4 (hoof)
  cube.bottomW = 1.3;
  cube.loadShape();
  cube.color = [0,0,0,1];
  cube.matrix.set(m_parent);
  cube.matrix.translate(0,-(length-.055),.0001);
  cube.matrix.rotate(5,0,0,1);
  cube.matrix.scale(.15,.2,.15);
  cube.render();
  cube.bottomW = 1;
  cube.loadShape();

  //#endregion
  
  //#region BACK RIGHT LEG
  // br leg segment 1
  length = 1.6/3;
  cube.color = [1,1,1,1];
  cube.matrix.set(m_body);
  cube.matrix.translate(.4,-.65,.2);
  cube.matrix.rotate(-30,0,0,1);
  m_parent.set(cube.matrix);
  cube.matrix.scale(.2,length,.2);
  cube.render();

  // br leg segment 2
  cube.color = [.3,.3,.3,1];
  cube.matrix.set(m_parent);
  cube.matrix.translate(0,-(length-.055),.0001);
  cube.matrix.rotate(70,0,0,1);
  m_parent.set(cube.matrix);
  length = .9;
  cube.matrix.scale(.15,length,.15);
  cube.render();

  // br leg segment 3
  cube.matrix.set(m_parent);
  cube.matrix.translate(0,-(length-.055),.0001);
  cube.matrix.rotate(-45,0,0,1);
  m_parent.set(cube.matrix);
  length = 2.15;
  cube.matrix.scale(.15,length,.15);
  cube.render();

  // br leg segment 4 (hoof)
  cube.bottomW = 1.3;
  cube.loadShape();
  cube.matrix.set(m_parent);
  cube.matrix.translate(0,-(length-.055),.0001);
  cube.matrix.rotate(5,0,0,1);
  cube.matrix.scale(.15,.2,.15);
  cube.render();
  cube.bottomW = 1;
  cube.loadShape();
  //#endregion
  
  //#region FRONT LEFT LEG
  // fl leg segment 1
  length = .4;
  cube.color = [1,1,1,1];
  cube.matrix.set(m_body);
  cube.matrix.translate(-.4,-.65,-.2);
  cube.matrix.rotate(40,0,0,1);
  m_parent.set(cube.matrix);
  cube.matrix.scale(.2,length,.2);
  cube.render();

  // fl leg segment 2
  cube.color = [0,0,0,1];
  cube.matrix.set(m_parent);
  cube.matrix.translate(0,-(length-.055),.0001);
  cube.matrix.rotate(-55,0,0,1);
  m_parent.set(cube.matrix);
  length = 1.35;
  cube.matrix.scale(.15,length,.15);
  cube.render();

  // fl leg segment 3
  cube.color = [0,0,0,1];
  cube.matrix.set(m_parent);
  cube.matrix.translate(0,-(length-.055),.0001);
  cube.matrix.rotate(15,0,0,1);
  m_parent.set(cube.matrix);
  length = 1.7;
  cube.matrix.scale(.15,length,.15);
  cube.render();

  // fl leg segment 4 (hoof)
  cube.bottomW = 1.3;
  cube.loadShape();
  cube.matrix.set(m_parent);
  cube.matrix.translate(0,-(length-.055),.0001);
  cube.matrix.rotate(-2,0,0,1);
  cube.matrix.scale(.15,.2,.15);
  cube.render();
  cube.bottomW = 1;
  cube.loadShape();
  //#endregion

  //#region FRONT RIGHT LEG
  // fr leg segment 1
  length = .4;
  cube.color = [1,1,1,1];
  cube.matrix.set(m_body);
  cube.matrix.translate(-.4,-.65,.2);
  cube.matrix.rotate(40,0,0,1);
  m_parent.set(cube.matrix);
  cube.matrix.scale(.2,length,.2);
  cube.render();

  // fr leg segment 2
  cube.color = [.3,.3,.3,1];
  cube.matrix.set(m_parent);
  cube.matrix.translate(0,-(length-.055),.0001);
  cube.matrix.rotate(-55,0,0,1);
  m_parent.set(cube.matrix);
  length = 1.35;
  cube.matrix.scale(.15,length,.15);
  cube.render();

  // fr leg segment 3
  cube.color = [.3,.3,.3,1];
  cube.matrix.set(m_parent);
  cube.matrix.translate(0,-(length-.055),.0001);
  cube.matrix.rotate(15,0,0,1);
  m_parent.set(cube.matrix);
  length = 1.7;
  cube.matrix.scale(.15,length,.15);
  cube.render();
  /**/

  // fr leg segment 4 (hoof)
  cube.bottomW = 1.3;
  cube.loadShape();
  cube.matrix.set(m_parent);
  cube.matrix.translate(0,-(length-.055),.0001);
  cube.matrix.rotate(-2,0,0,1);
  cube.matrix.scale(.15,.2,.15);
  cube.render();
  cube.bottomW = 1;
  cube.loadShape();
  //#endregion

  //#region NECK
  cube.bottomW = .5;
  cube.loadShape();
  cube.color = [1.0,1.0,1.0,1.0];
  cube.matrix.set(m_body);
  cube.matrix.translate(-.3,-.2,0);
  cube.matrix.rotate(-145,0,0,1);
  m_parent.set(cube.matrix);
  length = .45
  cube.matrix.scale(length,length,length);
  cube.render();
  //#endregion

  //#region HEAD
  cube.bottomW = .9;
  cube.loadShape();
  cube.color = [0.0,0.0,0.0,1.0];
  cube.matrix.set(m_parent);
  cube.matrix.translate(-.1,-length,0);
  cube.matrix.rotate(75,0,0,1);
  m_parent.set(cube.matrix);
  cube.matrix.scale(.3,.5,.3);
  cube.render();
  //#endregion

  //#region EARS
  cube.bottomW = .5;
  cube.loadShape();
  cube.color = [0.0,0.0,0.0,1.0];
  cube.matrix.set(m_parent);
  cube.matrix.translate(0,0,-.15);
  cube.matrix.rotate(-140,-120,30,1);
  length = .25;
  cube.matrix.scale(.2,length,.2);
  cube.render();

  cube.matrix.set(m_parent);
  cube.matrix.translate(0,0,.15);
  cube.matrix.rotate(-140,120,-30,1);
  cube.matrix.scale(.2,length,.2);
  cube.render();
  
  //#endregion

  //#region TAIL
  cube.bottomW = .8;
  cube.loadShape();
  cube.color = [1.0,1.0,1.0,1.0];
  cube.matrix.set(m_body);
  cube.matrix.translate(.4,-.1,0);
  cube.matrix.rotate(45,0,0,1);
  length = .35;
  cube.matrix.scale(.2,length,.2);
  cube.render();
  cube.bottomW = 1;
  cube.loadShape();
  //#endregion

  cube.matrix.setIdentity();
}

function allCollected() {
  const winStats = document.getElementById("win-stats");
  if (collected == total_sheep) {
    collected = 0;
    winStats.innerHTML = "all sheep returned. your win !";
    return true;
  }
  winStats.innerHTML = `missing ${total_sheep-collected} sheep`
  return false;
}

function animate() {
  g_lightPos[0] = 20 * Math.cos(g_seconds / 2);
  g_lightPos[1] = 20 * Math.sin(g_seconds / 2);
  g_cubeAng = (g_cubeAng >= 360) ? 0 : g_cubeAng + 1;
  dirty = true;
}

function createSpotlight(pos, dir, size, gradient) {
  gl.uniform3f(u_spotPos, ...pos);
  gl.uniform3f(u_spotDirection, ...dir);
  gl.uniform1f(u_spotCosCutoff, Math.cos(size * Math.PI / 180));
  gl.uniform1f(u_spotExponent, gradient);
}