class Cube {
    constructor(tex, repeat, shine, topWidth = 1.0, bottomWidth = 1.0) {
        this.type = 'cube';
        this.color = [1.0,1.0,1.0,1.0];
        this.matrix = new Matrix4();
        this.normalMatrix = new Matrix4();
        this.topW = topWidth;
        this.bottomW = bottomWidth;
        this.vertexUVBuffer = gl.createBuffer();
        this.texN = 0;
        this.tex = tex;
        this.shine = shine;
        this.repeat = repeat;
        this.loadShape();
    }

    loadShape() {
        const vertices = [];
        const t_half = this.topW / 2;
        const b_half = this.bottomW / 2;

        let front, back, left, right, top, bottom;

        if (!this.repeat) {
            const tw = 1/4, th = 1/3;

            front = [tw, th, 2*tw, 2*th];
            back = [3*tw, th, 4*tw, 2*th];
            left = [0, th, tw, 2*th];
            right = [2*tw, th, 3*tw, 2*th];
            top = [tw, 2*th, 2*tw, 3*th];
            bottom = [tw, 0, 2*tw, th];
        } else {
            front = [0,0,1,1];
            back = [0,0,1,1];
            left = [0,0,1,1];
            right = [0,0,1,1];
            top = [0,0,1,1];
            bottom = [0,0,1,1];
        }

        // front
        vertices.push(
            -b_half,-1,b_half, front[0],front[1], 0,0,1,
            b_half,-1,b_half, front[2],front[1], 0,0,1,
            t_half,0,b_half, front[2],front[3], 0,0,1
        );
        vertices.push(
            -b_half,-1,b_half, front[0],front[1], 0,0,1,
            t_half,0,b_half, front[2],front[3], 0,0,1,
            -t_half,0,b_half, front[0],front[3], 0,0,1
        );

        // back
        vertices.push(
            b_half,-1,-b_half, back[0],back[1], 0,0,-1,
            -b_half,-1,-b_half, back[2],back[1], 0,0,-1,
            -t_half,0,-b_half, back[2],back[3], 0,0,-1
        );
        vertices.push(
            b_half,-1,-b_half, back[0],back[1], 0,0,-1,
            -t_half,0,-b_half, back[2],back[3], 0,0,-1,
            t_half,0,-b_half, back[0],back[3], 0,0,-1
        );

        // left
        vertices.push(
            -b_half,-1,-b_half, left[0],left[1], -1,0,0,
            -b_half,-1,b_half, left[2],left[1], -1,0,0,
            -t_half,0,b_half, left[2],left[3], -1,0,0
        );
        vertices.push(
            -b_half,-1,-b_half, left[0],left[1], -1,0,0,
            -t_half,0,b_half, left[2],left[3], -1,0,0,
            -t_half,0,-b_half, left[0],left[3], -1,0,0
        );

        // right
        vertices.push(
            b_half,-1,b_half, right[0],right[1], 1,0,0,
            b_half,-1,-b_half, right[2],right[1], 1,0,0,
            t_half,0,-b_half, right[2],right[3], 1,0,0
        );
        vertices.push(
            b_half,-1,b_half, right[0],right[1], 1,0,0,
            t_half,0,-b_half, right[2],right[3], 1,0,0,
            t_half,0,b_half, right[0],right[3], 1,0,0
        );

        // top
        vertices.push(
            -t_half,0,-t_half, top[0],top[1], 0,1,0,
            t_half,0,-t_half, top[2],top[1], 0,1,0,
            t_half,0,t_half, top[2],top[3], 0,1,0
        );
        vertices.push(
            -t_half,0,-t_half, top[0],top[1], 0,1,0,
            t_half,0,t_half, top[2],top[3], 0,1,0,
            -t_half,0,t_half, top[0],top[3], 0,1,0
        );

        // bottom
        vertices.push(
            -b_half,-1,-b_half, bottom[0],bottom[1], 0,-1,0,
            b_half,-1,-b_half, bottom[2],bottom[1], 0,-1,0,
            b_half,-1,b_half, bottom[2],bottom[3], 0,-1,0
        );
        vertices.push(
            -b_half,-1,-b_half, bottom[0],bottom[1], 0,-1,0,
            b_half,-1,b_half, bottom[2],bottom[3], 0,-1,0,
            -b_half,-1,b_half, bottom[0],bottom[3], 0,-1,0
        );

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexUVBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);

        const FSIZE = Float32Array.BYTES_PER_ELEMENT;
        gl.vertexAttribPointer(a_Position, 3, gl.FLOAT, false, FSIZE*8, 0);
        gl.enableVertexAttribArray(a_Position);
        gl.vertexAttribPointer(a_UV, 2, gl.FLOAT, false, FSIZE*8, FSIZE*3);
        gl.enableVertexAttribArray(a_UV);
        gl.vertexAttribPointer(a_Normal, 3, gl.FLOAT, false, FSIZE*8, FSIZE*5);
        gl.enableVertexAttribArray(a_Normal);
    }

    render() {
        this.normalMatrix.setInverseOf(this.matrix).transpose();

        gl.uniform1i(u_TexN, (g_normalOn) ? -3 : this.texN);
        gl.uniform1i(u_CurrTex, this.tex);
        gl.uniform1i(u_Shine, (this.shine) ? 1 : 0);
        gl.uniform4f(u_FragColor, ...this.color);
        gl.uniformMatrix4fv(u_ModelMatrix, false, this.matrix.elements);
        gl.uniformMatrix4fv(u_NormalMatrix, false, this.normalMatrix.elements);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexUVBuffer);

        const FSIZE = Float32Array.BYTES_PER_ELEMENT;
        gl.vertexAttribPointer(a_Position, 3, gl.FLOAT, false, FSIZE*8, 0);
        gl.enableVertexAttribArray(a_Position);
        gl.vertexAttribPointer(a_UV, 2, gl.FLOAT, false, FSIZE*8, FSIZE*3);
        gl.enableVertexAttribArray(a_UV);
        gl.vertexAttribPointer(a_Normal, 3, gl.FLOAT, false, FSIZE*8, FSIZE*5);
        gl.enableVertexAttribArray(a_Normal);

        gl.drawArrays(gl.TRIANGLES, 0, 36);
    }
}