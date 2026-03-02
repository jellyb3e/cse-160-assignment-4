class Model {
    constructor(filePath, shine) {
        this.filePath = filePath;
        this.color = [1,1,1,1];
        this.matrix = new Matrix4();
        this.normalMatrix = new Matrix4();
        this.texN = -2;
        this.shine = shine;
        this.isFullyLoaded = false;

        this.getFileContent().then(()=> {
            this.vertexBuffer = gl.createBuffer();
            this.normalBuffer = gl.createBuffer();

            if (!this.vertexBuffer || !this.normalBuffer) {
                console.log("Failed to create buffers for", this.filePath);
                return;
            }
        });
    }

    parseModel(fileContent) {
        const lines = fileContent.split("\n");
        const allVertices = [];
        const allNormals = [];

        const unpackedVerts = [];
        const unpackedNormals = [];

        for (let line of lines) {
            const tokens = line.split(" ");

            if (tokens[0] == "v") {
                allVertices.push(parseFloat(tokens[1]),parseFloat(tokens[2]),parseFloat(tokens[3]));
            } else if (tokens[0] == "vn") {
                allNormals.push(parseFloat(tokens[1]),parseFloat(tokens[2]),parseFloat(tokens[3]));
            } else if (tokens[0] == "f") {
                for (const face of [tokens[1],tokens[2],tokens[3]]) {
                    const indices = face.split("//");
                    const vertexIndex = (parseInt(indices[0])-1) * 3;
                    const normalIndex = (parseInt(indices[1])-1) * 3;

                    unpackedVerts.push(
                        allVertices[vertexIndex],
                        allVertices[vertexIndex+1],
                        allVertices[vertexIndex+2]
                    )

                    unpackedNormals.push(
                        allNormals[normalIndex],
                        allNormals[normalIndex+1],
                        allNormals[normalIndex+2]
                    )
                }
            }
        }
        
        this.modelData = {
            vertices: new Float32Array(unpackedVerts),
            normals: new Float32Array(unpackedNormals)
        }
        this.isFullyLoaded = true;
    }

    render() {
        if (!this.isFullyLoaded) return;
        gl.uniform1i(u_TexN, (g_normalOn) ? -3 : this.texN);
        gl.uniform1i(u_Shine, (this.shine) ? 1 : 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this.modelData.vertices, gl.STATIC_DRAW);
        gl.vertexAttribPointer(a_Position,3,gl.FLOAT,false,0,0);
        gl.enableVertexAttribArray(a_Position);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.normalBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this.modelData.normals, gl.STATIC_DRAW);
        gl.vertexAttribPointer(a_Normal,3,gl.FLOAT,false,0,0);
        gl.enableVertexAttribArray(a_Normal);

        gl.uniformMatrix4fv(u_ModelMatrix,false,this.matrix.elements);
        gl.uniform4fv(u_FragColor, this.color);

        this.normalMatrix.setInverseOf(this.matrix).transpose();
        gl.uniformMatrix4fv(u_NormalMatrix,false,this.normalMatrix.elements);

        gl.drawArrays(gl.TRIANGLES,0,this.modelData.vertices.length/3);
    }

    async getFileContent() {
        try {
            const response = await fetch(this.filePath);
            if (!response.ok) throw new Error(`Could not load file "${this.filePath}". Are you sure the file name/path are correct?`);

            const fileContent = await response.text();
            this.parseModel(fileContent);
        } catch (e) {
            throw new Error(`Something went wrong when loading ${this.filePath}. Error: ${e}`);
        }
    }
}
