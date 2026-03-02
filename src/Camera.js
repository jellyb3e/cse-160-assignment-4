class Camera {
    constructor() {
        this.eye = new Vector3([0, 0, 3]);
        this.at = new Vector3([0, 0, -100]);
        this.up = new Vector3([0, 1, 0]);

        this.forward = new Vector3();
        this.right = new Vector3();

        this.tmp = new Vector3();
        this.rotMat = new Matrix4();
        this.d_move = 0.05;
        this.d_look = 0.4;

        this.updateVectors();
    }

    updateForward() {
        this.forward.set(this.at);
        this.forward.sub(this.eye);
        this.forward.normalize();
    }

    updateRight() {
        this.right.set(Vector3.cross(this.forward, this.up));
        this.right.normalize();
    }

    updateVectors() {
        this.updateForward();
        this.updateRight();
    }

    moveForward() {
        this.updateForward();
        this.tmp.set(this.forward);
        this.tmp.mul(this.d_move);
        this.eye.add(this.tmp);
        this.at.add(this.tmp);
    }

    moveBack() {
        this.updateForward();
        this.tmp.set(this.forward);
        this.tmp.mul(-this.d_move);
        this.eye.add(this.tmp);
        this.at.add(this.tmp);
    }

    moveLeft() {
        this.updateVectors();
        this.tmp.set(this.right);
        this.tmp.mul(-this.d_move);
        this.eye.add(this.tmp);
        this.at.add(this.tmp);
    }

    moveRight() {
        this.updateVectors();
        this.tmp.set(this.right);
        this.tmp.mul(this.d_move);
        this.eye.add(this.tmp);
        this.at.add(this.tmp);
    }

    panX(dx) {
        this.updateForward();

        this.rotMat.setRotate(-dx * this.d_look, ...this.up.elements);

        const newForward = this.rotMat.multiplyVector3(this.forward);
        newForward.normalize();

        this.at.set(this.eye);
        this.at.add(newForward);
    }

    panLeft(sign = 1) {
        this.tmp.set(this.at);
        this.tmp.sub(this.eye);
        this.rotMat.setRotate(sign*3,...this.up.elements);

        this.at.set(this.rotMat.multiplyVector3(this.tmp));
        this.at.add(this.eye);
    }

    panRight() {
        this.panLeft(-1);
    }

    panY(dy) {
        this.updateVectors();

        this.rotMat.setRotate(-dy * this.d_look, ...this.right.elements);

        const newForward = this.rotMat.multiplyVector3(this.forward);
        newForward.normalize();

        const dot = Vector3.dot(newForward, this.up);
        if (Math.abs(dot) < 0.99) {
            this.at.set(this.eye);
            this.at.add(newForward);
        }
    }

    getForwardBlockCoords() {
        this.updateVectors();

        this.tmp.set(this.eye);
        this.tmp.add(this.forward);

        return [
            Math.floor(this.tmp.elements[0]+.5) + g_mapOffset,
            Math.floor(this.tmp.elements[1]),
            Math.floor(this.tmp.elements[2]+.5) + g_mapOffset,
        ];
    }

}