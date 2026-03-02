class Sphere {
    constructor(tex, repeat, shine) {
        this.type = 'sphere';
        this.color = [1.0,1.0,1.0,1.0];
        this.matrix = new Matrix4();
        this.normalMatrix = new Matrix4();
        this.vertexUVBuffer = gl.createBuffer();
        this.texN = 0;
        this.tex = tex;
        this.repeat = repeat;
        this.shine = shine;
        this.vertexCount = 0;
        this.loadShape();
    }

    loadShape() {
        const vertices = [];
        const d = Math.PI / 10;

        for (let t = 0; t < Math.PI; t += d) {
            for (let r = 0; r < 2 * Math.PI; r += d) {
                const p1 = this.getPoint(t, r);
                const p2 = this.getPoint(t + d, r);
                const p3 = this.getPoint(t, r + d);
                const p4 = this.getPoint(t + d, r + d);

                const uv1 = this.getUV(t, r);
                const uv2 = this.getUV(t + d, r);
                const uv3 = this.getUV(t, r + d);
                const uv4 = this.getUV(t + d, r + d);

                vertices.push(
                    ...p1, ...uv1, ...p1,
                    ...p2, ...uv2, ...p2,
                    ...p4, ...uv4, ...p4
                );

                vertices.push(
                    ...p1, ...uv1, ...p1,
                    ...p4, ...uv4, ...p4,
                    ...p3, ...uv3, ...p3
                );
            }
        }

        this.vertexCount = vertices.length / 8;

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexUVBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    }

    getPoint(t, r) {
        return [Math.sin(t) * Math.cos(r), Math.sin(t) * Math.sin(r), Math.cos(t)];
    }

    getUV(t, r) {
        return [r / (2 * Math.PI), t / Math.PI];
    }

    render() {
        gl.uniform1i(u_TexN, (g_normalOn) ? -3 : this.texN);
        gl.uniform1i(u_CurrTex, this.tex);
        gl.uniform1i(u_Shine, (this.shine) ? 1 : 0);
        gl.uniform4f(u_FragColor, ...this.color);
        gl.uniformMatrix4fv(u_ModelMatrix, false, this.matrix.elements);

        this.normalMatrix.setInverseOf(this.matrix).transpose();
        gl.uniformMatrix4fv(u_NormalMatrix,false,this.normalMatrix.elements);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexUVBuffer);

        const FSIZE = Float32Array.BYTES_PER_ELEMENT;

        gl.vertexAttribPointer(a_Position, 3, gl.FLOAT, false, FSIZE*8, 0);
        gl.enableVertexAttribArray(a_Position);

        gl.vertexAttribPointer(a_UV, 2, gl.FLOAT, false, FSIZE*8, FSIZE*3);
        gl.enableVertexAttribArray(a_UV);

        gl.vertexAttribPointer(a_Normal, 3, gl.FLOAT, false, FSIZE*8, FSIZE*5);
        gl.enableVertexAttribArray(a_Normal);

        gl.drawArrays(gl.TRIANGLES, 0, this.vertexCount);
    }
}