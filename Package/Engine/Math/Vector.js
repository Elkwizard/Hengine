/**
 * Represents a multidimensional vector.
 * @abstract
 * @prop Number mag | The magnitude of the vector
 * @prop Number sqrMag | The squared magnitude of the vector
 * @prop Vector normalized | The unit vector in the same direction of the vector
 */
class Vector extends Operable {
	static modValues = [];
	constructor() {
		super();
	}
	set sqrMag(a) {
		this.mag = Math.sqrt(a);
	}
	get sqrMag() {
		return this.dot(this);
	}
	set mag(m) {
		return this.mul(m / this.mag);
	}
	get mag() {
		return Math.sqrt(this.sqrMag);
	}
	set normalized(a) {
		a.times(this.mag, this);
	}
	get normalized() {
		return this.get().normalize();
	}
	get Matrix() {
		return this.constructor.Matrix;
	}
	get TransformMatrix() {
		return this.constructor.TransformMatrix;
	}
	get size() {
		return this.constructor.size;
	}
	compare(v1, v2) {
		return v1.dot(this) > v2.dot(this) ? v1 : v2;
	}
	/**
	 * Normalizes the vector in-place and returns the caller.
	 * @return Vector
	 */
	normalize() {
		return this.div(this.mag || 1);
	}
	/**
	 * Returns a copy of the vector clamped to zero if its magnitude is below a certain threshold.
	 * Useful for combating stick drift in controller inputs.
	 * @prop Number threshold? | The maximum magnitude which will be clamped to zero. Default is 0.1
	 * @return Vector
	 */
	dead(threshold = 0.1) {
		return this.sqrMag <= threshold ** 2 ? this.constructor.zero : this.get();
	}
	/**
	 * Computes the dot product between the caller and another vector.
	 * @param Vector other | The vector to take the dot product with 
	 * @return Number
	 */
	dot(v) {
		const { modValues } = this.constructor;

		let result = 0;
		for (let i = 0; i < modValues.length; i++) {
			const field = modValues[i];
			result += this[field] * v[field];
		}

		return result;
	}
	/**
	 * Computes the reflection of the caller off a provided normal vector.
	 * Doesn't mutate the caller.
	 * @param Vector normal | The normal vector to reflect off of
	 * @return Vector
	 */
	reflect(normal) {
		return this.minus(normal.times(2 * this.dot(normal) / normal.sqrMag));
	}
	/**
	 * Computes the projection of the caller onto another vector.
	 * Doesn't mutate the caller.
	 * @param Vector other | The vector to project the caller onto
	 * @return Vector
	 */
	projectOnto(v) {
		return v.times(this.dot(v) / v.sqrMag);
	}
	/**
	 * Computes a version of the caller with one coordinate axis replaced with 0.
	 * This is equivalent to `this.minus(this.projectOnto(axis))` for `axis.mag === 1`.
	 * Doesn't mutate the caller.  
	 * @param Vector axis | The unit vector axis to remove from the caller
	 * @return Vector
	 */
	without(v) {
		return this.minus(v.times(this.dot(v)));
	}
	bestFit(v) {
		return this.dot(v) < 0 ? this.inverse : this.get();
	}
	proxy(handler, outKeys) {
		const mod = this.constructor.modValues;
		outKeys ??= mod;
		for (let i = 0; i < mod.length; i++) {
			const key = mod[i];
			const outKey = outKeys[i];
			delete this[key];
			Object.defineProperty(this, key, {
				get: () => handler[outKey],
				set: value => handler[outKey] = value
			});
		}
		return this;
	}
	onChange(handler) {
		const mod = this.constructor.modValues;
		for (let i = 0; i < mod.length; i++)
			objectUtils.onChange(this, mod[i], handler);
		return this;
	}
	static physicsProxy(v) {
		const result = this.zero;
		const mod = this.modValues;
		for (let i = 0; i < mod.length; i++) {
			const key = mod[i];
			delete result[key];
			Object.defineProperty(result, key, {
				get: () => v.get(i),
				set: value => v.set(i, value)
			});
		}
		return result;
	}
	/**
	 * Computes the distance between two vectors. 
	 * @param Vector a | The first vector
	 * @param Vector b | The second vector
	 * @return Number
	 */
	static dist(a, b) {
		return a.minus(b).mag;
	}
	/**
	 * Computes the squared distance between two vectors. 
	 * @param Vector a | The first vector
	 * @param Vector b | The second vector
	 * @return Number
	 */
	static sqrDist(a, b) {
		return a.minus(b).sqrMag;
	}
	/**
	 * Interpolates between two vectors, such that the magnitude and the angle of the direction are interpolated linearly.
	 * @param Vector a | The start of the interpolation
	 * @param Vector b | The end of the interpolation
	 * @param Number t | The interpolation parameter, on [0, 1]
	 * @return Vector
	 */
	static slerp(a, b, t) {
		const magA = a.mag;
		const magB = b.mag;
		const cos = a.dot(b) / (magA * magB);
		const theta = Math.acos(Number.clamp(cos, -1, 1));
		const x = Number.clamp(Math.cos(theta * t), -1, 1);
		const coX = 1 - x ** 2;
		let result;
		if (cos ** 2 === 1) {
			const y = Math.sqrt(coX);
			const normalizedA = a.times(1 / magA);
			result = normalizedA.times(x)
				.add(normalizedA.normal.mul(y));
		} else {
			const y = Math.sqrt(coX / (1 - cos ** 2));
			result = a.times((x - cos * y) / magA)
				.add(b.times(y / magB));
		}
		return result.times(Number.lerp(magA, magB, t));
	}
	/**
	 * Returns the size of the vector type.
	 * @return Number
	 */
	static get size() {
		return this.modValues.length;
	}
	static get Matrix() {
		return Matrix[this.size];
	}
	static get TransformMatrix() {
		return Matrix[this.size + 1];
	}
}

{ // toString
	const methods = ["toString", "toFixed", "toMaxed"];
	for (let i = 0; i < methods.length; i++) {
		const method = methods[i];
		Vector.prototype[method] = function (arg) {
			if (method === "toString") arg = undefined;

			const { modValues } = this.constructor;

			let result = "\u27e8 " + this[modValues[0]][method](arg);
			for (let j = 1; j < modValues.length; j++)
				result += ", " + this[modValues[j]][method](arg);
			result += " \u27e9";

			return result;
		}
	}
}

{
	const proto = (key, value) => Object.defineProperty(Number.prototype, key, { value, enumerable: false });

	// Make Number behave like Vector
	Object.defineProperty(Number.prototype, "mag", {
		get() {
			return Math.abs(this);
		},
		enumerable: false
	});
	Object.defineProperty(Number.prototype, "sqrMag", {
		get() {
			return this ** 2;
		},
		enumerable: false
	});

	Number.filled = n => n;
	Number.bound = ns => {
		if (!ns.length)
			return { min: Infinity, max: -Infinity };

		let min = ns[0];
		let max = min;
		for (let i = 1; i < ns.length; i++) {
			const value = ns[i];
			if (value < min) min = value;
			else if (value > max) max = value;
		}

		return { min, max };
	};
	proto("op", function (v, fn) { return fn(this, v); });
	proto("map", function (fn) { return fn(this); });
	proto("dot", function (n) { return this * n; });
	proto("plus", function (n) { return this + n; });
	proto("minus", function (n) { return this - n; });
	proto("times", function (n) { return this * n; });
	proto("over", function (n) { return this / n; });
	proto("modBy", function (n) { return this % n; });
	proto("pow", function (n) { return this ** n; });
	proto("get", function () { return +this; });
	proto("equals", function (n) { return this === n || Math.abs(this - n) < MathObject.EPSILON; });
	proto("total", function () { return this; });
	proto("toMaxed", function (digits) {
		const factor = 10 ** digits;
		return String(Math.round(this * factor) / factor);
	});

	Number.zero = 0;

	objectUtils.inherit(Number, Vector);
}

/**
 * Represents a 2D vector.
 * ```js
 * const i = new Vector2(1, 0);
 * const j = new Vector2(0, 1);
 * console.log(i.dot(j)); // 0
 * console.log(i.cross(j)); // 1
 * console.log(i.plus(j).normalize()); // (1/√2, 1/√2)
 * ```
 * @prop Number [C] | The C-coordinate of the vector (`x` or `y`)
 * @prop Number angle | The clockwise (in Screen-Space) angle of the vector from the horizontal
 * @prop Vector2 normal | The vector with the same magnitude but perpendicular direction. Right-handed (in Screen-Space)
 * @prop<static, immutable> String[] modValues | The modifiable elements of the vector, `["x", "y"]`
 * @name_subs C: x, y
 */
class Vector2 extends Vector {
	static modValues = ["x", "y"];
	/**
	 * Creates a new Vector2.
	 * @param Number x | The x component
	 * @param Number y | The y component
	 */
	constructor(x, y = x) {
		super();
		this.x = x;
		this.y = y;
	}
	set angle(angle) {
		const { mag } = this;
		this.x = Math.cos(angle) * mag;
		this.y = Math.sin(angle) * mag;
	}
	get angle() {
		return Math.atan2(this.y, this.x);
	}
	set normal(a) {
		let normNorm = new Vector2(-a.y, a.x);
		normNorm.mag = this.mag;
		this.x = normNorm.x;
		this.y = normNorm.y;
		return this;
	}
	get normal() {
		return new Vector2(-this.y, this.x);
	}
	get sqrMag() {
		return this.x * this.x + this.y * this.y;
	}
	set mag(m) {
		const { mag } = this;
		if (mag) {
			const factor = m / mag;
			this.x *= factor;
			this.y *= factor;
		}
	}
	get mag() {
		return Math.sqrt(this.x * this.x + this.y * this.y);
	}
	get inverse() {
		return new Vector2(-this.x, -this.y);
	}
	get(result = new Vector2()) {
		result.x = this.x;
		result.y = this.y;
		return result;
	}
	equals(v) {
		if (this === v) return true;
		if (v === undefined || v.constructor !== Vector2) return false;
		const { EPSILON } = MathObject;
		return Math.abs(this.x - v.x) < EPSILON && Math.abs(this.y - v.y) < EPSILON;
	}
	op(v, fn, dst = new Vector2()) {
		if (typeof v === "number") {
			dst.x = fn(this.x, v);
			dst.y = fn(this.y, v);
		} else {
			dst.x = fn(this.x, v.x);
			dst.y = fn(this.y, v.y);
		}
		return dst;
	}
	/**
	 * Rotates the vector clockwise (in Screen-Space). This operation is in-place and returns the caller.
	 * @param Number angle | The amount (in radians) to rotate by
	 * @return Vector2
	 */
	rotate(angle) {
		let cos = Math.cos(angle);
		let sin = Math.sin(angle);
		let t_x = this.x;
		let t_y = this.y;
		this.x = t_x * cos - t_y * sin;
		this.y = t_x * sin + t_y * cos;
		return this;
	}
	/**
	 * Returns a copy of the vector rotated clockwise (in Screen-Space) by a specified angle.
	 * @param Number angle | The amount (in radians) to rotate by 
	 * @return Vector2
	 */
	rotated(angle) {
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		return new Vector2(this.x * cos - this.y * sin, this.x * sin + this.y * cos);
	}
	dot(v) {
		return this.x * v.x + this.y * v.y;
	}
	/**
	 * Returns the 2D "cross product" (x1 * y2 - y1 * x2) between the caller and another vector.
	 * @param Vector2 v | The second vector in the product 
	 * @return Number
	 */
	cross(v) {
		return this.x * v.y - this.y * v.x;
	}
	projectOnto(v, result) {
		const dot = this.x * v.x + this.y * v.y;
		const mag2 = v.x ** 2 + v.y ** 2;
		const k = dot / mag2;
		return v.times(k, result);
	}
	without(v) {
		const dot = this.x * v.x + this.y * v.y;
		return new Vector2(this.x - v.x * dot, this.y - v.y * dot);
	}
	normalize() {
		const f = 1 / (this.mag || 1);
		this.x *= f;
		this.y *= f;
		return this;
	}
	invert() {
		this.x = -this.x;
		this.y = -this.y;
		return this;
	}
	plus(v) {
		if (typeof v === "number")
			return new Vector2(this.x + v, this.y + v);
		return new Vector2(this.x + v.x, this.y + v.y);
	}
	minus(v) {
		if (typeof v === "number")
			return new Vector2(this.x - v, this.y - v);
		return new Vector2(this.x - v.x, this.y - v.y);
	}
	times(v) {
		if (typeof v === "number")
			return new Vector2(this.x * v, this.y * v);
		return new Vector2(this.x * v.x, this.y * v.y);
	}
	over(v) {
		if (typeof v === "number")
			return new Vector2(this.x / v, this.y / v);
		return new Vector2(this.x / v.x, this.y / v.y);
	}
	modBy(v) {
		if (typeof v === "number")
			return new Vector2(this.x % v, this.y % v);
		return new Vector2(this.x % v.x, this.y % v.y);
	}
	add(v) {
		if (typeof v === "number") {
			this.x += v;
			this.y += v;
		} else {
			this.x += v.x;
			this.y += v.y;
		}
		return this;
	}
	sub(v) {
		if (typeof v === "number") {
			this.x -= v;
			this.y -= v;
		} else {
			this.x -= v.x;
			this.y -= v.y;
		}
		return this;
	}
	mul(v) {
		if (typeof v === "number") {
			this.x *= v;
			this.y *= v;
		} else {
			this.x *= v.x;
			this.y *= v.y;
		}
		return this;
	}
	div(v) {
		if (typeof v === "number") {
			this.x /= v;
			this.y /= v;
		} else {
			this.x /= v.x;
			this.y /= v.y;
		}
		return this;
	}
	mod(v) {
		if (typeof v === "number") {
			this.x %= v;
			this.y %= v;
		} else {
			this.x %= v.x;
			this.y %= v.y;
		}
		return this;
	}
	toPhysicsVector(result = new Physics2.VectorN_2_()) {
		result.setAll(this.x, this.y);
		return result;
	}
	static fromPhysicsVector(v, result = Vector2.zero) {
		result.x = v.get(0);
		result.y = v.get(1);
		return result;
	}
	/**
	 * @group static get left, static get right, static get up, static get down
	 * Returns a new unit vector pointing in a specified direction (in Screen-Space).
	 * @return Vector2
	 */
	static get left() {
		return new Vector2(-1, 0);
	}
	static get right() {
		return new Vector2(1, 0);
	}
	static get up() {
		return new Vector2(0, -1);
	}
	static get down() {
		return new Vector2(0, 1);
	}
	/**
	 * Returns a new vector with both components initialized to 0.
	 * @return Vector2
	 */
	static get origin() {
		return new Vector2(0, 0);
	}
	/**
	 * Creates a vector with a specified x component and a y component of 0.
	 * @param Number x | The x coordinate
	 * @return Vector2
	 */
	static x(x) {
		return new Vector2(x, 0);
	}
	/**
	 * Creates a vector with a specified y component and an x component of 0.
	 * @param Number y | The y coordinate
	 * @return Vector2
	 */
	static y(y) {
		return new Vector2(0, y);
	}
	/**
	 * Creates a unit vector with a specified clockwise (in Screen-Space) angle from the horizontal.
	 * @param Number angle | The angle of the vector
	 * @return Vector2
	 */
	static fromAngle(a) {
		return Vector2.polar(a);
	}
	/**
	 * Creates a cartesian vector from a given set of polar coordinates .
	 * @param Number θ | The clockwise (in Screen-Space) angle from the horizontal
	 * @param Number r? | The distance from the origin. Default is 1 
	 * @return Vector2 
	 */
	static polar(θ, r = 1) {
		return new Vector2(Math.cos(θ) * r, Math.sin(θ) * r);
	}
	static fromPoint(p) {
		return new Vector2(p.x || 0, p.y || 0);
	}
}
D2.Vector = Vector2;

/**
 * Represents a 3D vector.
 * @prop Number [C] | The C-coordinate of the vector (`x`, `y`, or `z`)
 * @prop Number angle[UV] | The counter-clockwise angle of the vector from the horizontal on the U-V plane. e.g. `vec.angleXY` or `vec.angleYZ`
 * @prop<static, immutable> String[] modValues | The modifiable elements of the vector, `["x", "y", "z"]`
 * @name_subs UV: XY, XZ, YZ; C: x, y, z
 */
class Vector3 extends Vector {
	static modValues = ["x", "y", "z"];
	/**
	 * Creates a new Vector3.
	 * @param Number x | The x component
	 * @param Number y | The y component
	 * @param Number z | The z component
	 */
	constructor(x, y = x, z = x) {
		super();
		this.x = x;
		this.y = y;
		this.z = z;
	}
	op(v, fn, dst = new Vector3()) {
		if (typeof v === "number") {
			dst.x = fn(this.x, v);
			dst.y = fn(this.y, v);
			dst.z = fn(this.z, v);
		} else {
			dst.x = fn(this.x, v.x);
			dst.y = fn(this.y, v.y);
			dst.z = fn(this.z, v.z);
		}
		return dst;
	}
	dot(other) {
		return this.x * other.x + this.y * other.y + this.z * other.z;
	}
	/**
	 * Returns a vector which is perpendicular to the caller.
	 * This is not guaranteed to have any other properties.
	 * @return Vector3
	 */
	get normal() {
		if (Math.abs(this.z) === Math.max(
			Math.abs(this.x),
			Math.abs(this.y),
			Math.abs(this.z)
		)) return this.cross(Vector3.left);
		
		return this.cross(Vector3.forward);
	}
	/**
	 * Returns the cross product between the caller and another vector.
	 * @param Vector3 v | The second vector in the product 
	 * @param Vector3 result? | The destination to store the resulting Vector in. If not specified, a new Vector will be created
	 * @return Number
	 */
	cross(v, result = Vector3.zero) {
		const u = this;
		result.x = u.y * v.z - u.z * v.y;
		result.y = u.z * v.x - u.x * v.z;
		result.z = u.x * v.y - u.y * v.x;
		return result;
	}
	/**
	 * Returns a matrix such that for Vector3s `u` and `v`, `u.crossMatrix().times(v)` is the same as `u.cross(v)`. 
	 * @param Matrix3 result? | The destination to store the resulting matrix in. If this is not specified, a new matrix will be created
	 * @return Matrix3
	 */
	crossMatrix(result = new Matrix3()) {
		const { x, y, z } = this;
		return Matrix3.create(
			0, -z, y,
			z, 0, -x,
			-y, x, 0,
			result
		);
	}
	/**
	 * @name rotate
	 * Rotates the vector counter-clockwise about a given axis by a specified angle in-place.
	 * Returns the caller.
	 * @param Vector3 angle | The direction of this vector is the axis of rotation, and the magnitude is the angle
	 * @return Vector3
	 */
	rotate(angle) {
		return Quaternion.fromRotation(angle).rotate(this, this);
	}
	/**
	 * @name rotated
	 * Rotates a copy of the vector counter-clockwise about a given axis by a specified angle.
	 * Returns the rotated copy.
	 * @param Vector3 angle | The direction of this vector is the axis of rotation, and the magnitude is the angle
	 * @return Vector3
	 */
	rotated(angle) {
		return this.get().rotate(angle);
	}
	/**
	 * @name rotate[UV]
	 * @name_subs UV: XY, XZ, YZ
	 * Rotates the vector counter-clockwise on the U-V plane. This operation is in-place and returns the caller.
	 * e.g. `vec.rotateYZ(0.1)`
	 * @param Number angle | The amount (in radians) to rotate by
	 * @return Vector3
	 */
	/**
	 * @name rotated[UV]
	 * @name_subs UV: XY, XZ, YZ
	 * Returns a copy of the vector rotated counter-clockwise on the U-V plane.
	 * @param Number angle | The amount (in radians) to rotate by
	 * @return Vector3
	 */
	/**
	 * Rotates the vector counter-clockwise in-place about a specified axis.
	 * Returns the caller.
	 * @param Vector3 axis | The axis to rotate about
	 * @param Number angle | The angle to rotate by 
	 * @return Vector3
	 */
	rotateAboutAxis(axis, angle) {
		return Quaternion.fromRotation(axis, angle).rotate(this, this);
	}
	/**
	 * Returns a copy of the vector rotated counter-clockwise about a specified axis.
	 * @param Vector3 axis | The axis to rotate about
	 * @param Number angle | The angle to rotate by 
	 * @return Vector3
	 */
	rotatedAboutAxis(axis, angle, result) {
		return this.get(result).rotateAboutAxis(axis, angle);
	}
	/**
	 * Returns the smallest rotation (in axis-angle form) that could rotate the caller to face in a given direction.
	 * @param Vector3 target | The target direction to rotate toward
	 * @param Vector3 axis? | The axis to use for the angle if multiple could be valid (rotations by π). If not a provided, an unspecified correct axis will be used
	 * @return Vector3 
	 */
	angleTo(target, axis) {
		const cross = this.cross(target);
		const dot = this.dot(target);
		if (cross.sqrMag.equals(0)) {
			if (dot < 0) {
				axis ??= this.normal;
				return axis.normalized.mul(Math.PI);
			}

			return Vector3.zero;
		}
		
		cross.mag = Math.acos(dot / (this.mag * target.mag));
		return cross;
	}
	toPhysicsVector(result = new Physics3.VectorN_3_()) {
		result.setAll(this.x, this.y, this.z);
		return result;
	}
	static fromPhysicsVector(v, result = Vector3.zero) {
		result.x = v.get(0);
		result.y = v.get(1);
		result.z = v.get(2);
		return result;
	}
	/**
	 * Returns the result of applying a series of rotations in sequence.
	 * The order is opposite that of matrix multiplication, in the sense that the array `[angle1, angle2, angle3]` represents rotating first by `angle1`, then by `angle2`, and finally by `angle3`.
	 * Returns the final orientation after applying all the provided rotations to an identity orientation.
	 * @param Vector3[] angles | The rotations to apply
	 * @return Vector3
	 */
	static composeRotations(angles) {
		if (!angles.length) return Vector3.zero;
		if (angles.length === 1) return angles[0];

		return angles
			.map(angle => Quaternion.fromRotation(angle))
			.reverse()
			.reduce((a, b) => a.times(b))
			.angle;
	}
	/**
	 * Returns the cartesian representation of a given point given its spherical coordinates.
	 * @param Number θ | The polar angle of the point
	 * @param Number φ | The azimuthal angle of the point
	 * @param Number r? | The radial distance of the point. Default is 1
	 * @return Vector3
	 */
	static polar(θ, φ, r = 1) {
		return new Vector3(
			r * Math.sin(θ) * Math.cos(φ),
			r * Math.sin(θ) * Math.sin(φ),
			r * Math.cos(θ)
		);
	}
	/**
	 * @group static get left, static get right, static get up, static get down, static get forward, static get backward
	 * Returns a new unit vector pointing in the specified direction.
	 * @return Vector3
	 */
	static get left() {
		return new Vector3(-1, 0, 0);
	}
	static get right() {
		return new Vector3(1, 0, 0);
	}
	static get up() {
		return new Vector3(0, -1, 0);
	}
	static get down() {
		return new Vector3(0, 1, 0);
	}
	static get forward() {
		return new Vector3(0, 0, 1);
	}
	static get backward() {
		return new Vector3(0, 0, -1);
	}
	/**
	 * Returns a new vector with all components equal to 0.
	 * @return Vector3
	 */
	static get origin() {
		return new Vector3(0, 0, 0);
	}
	/**
	 * Creates a vector with a specified x component and a y and z component of 0.
	 * @param Number x | The x coordinate
	 * @return Vector3
	 */
	static x(x) {
		return new Vector3(x, 0, 0);
	}
	/**
	 * Creates a vector with a specified y component and an x and z component of 0.
	 * @param Number y | The y coordinate
	 * @return Vector3
	 */
	static y(y) {
		return new Vector3(0, y, 0);
	}
	/**
	 * Creates a vector with a specified z component and an x and z component of 0.
	 * @param Number z | The z coordinate
	 * @return Vector3
	 */
	static z(z) {
		return new Vector3(0, 0, z);
	}
	static fromPoint(p) {
		return new Vector3(p.x || 0, p.y || 0, p.z || 0);
	}
}
D3.Vector = Vector3;

/**
 * Represents a 4D vector.
 * @prop Number [C] | The C-coordinate of the vector (`x`, `y`, `z`, or `w`)
 * @prop Number angle[UV] | The counter-clockwise angle of the vector from the horizontal on the U-V plane. e.g. `vec.angleYZ` or `vec.angleYW`
 * @prop<static, immutable> String[] modValues | The modifiable elements of the vector, `["x", "y", "z", "w"]`
 * @name_subs UV: XY, XZ, XW, YZ, YW, ZW; C: x, y, z, w
 */
class Vector4 extends Vector {
	static modValues = ["x", "y", "z", "w"];
	/**
	 * Creates a new Vector4.
	 * @param Number x | The x component
	 * @param Number y | The y component
	 * @param Number z | The z component
	 * @param Number w | The w component
	 */
	constructor(x, y = x, z = x, w = x) {
		super();
		this.x = x;
		this.y = y;
		this.z = z;
		this.w = w;
	}
	/**
	 * Returns a vector which is perpendicular to the caller.
	 * This is not guaranteed to have any other properties.
	 * @return Vector4
	 */
	get normal() {
		const { normalized } = this;
		const result = Vector4.left.without(normalized);
		const mag = result.mag;
		if (mag.equals(0))
			return Vector4.down.without(normalized).normalized;
		return result.div(mag);
	}
	/**
	 * @name rotate[UV]
	 * @name_subs UV: XY, XZ, XW, YZ, YW, ZW
	 * Rotates the vector counter-clockwise on the U-V plane. This operation is in-place and returns the caller.
	 * e.g. `vec.rotateZW(0.3)`
	 * @param Number angle | The amount (in radians) to rotate by
	 * @return Vector4
	 */
	/**
	 * @name rotated[UV]
	 * @name_subs UV: XY, XZ, XW, YZ, YW, ZW
	 * Returns a copy of the vector rotated counter-clockwise on the U-V plane.
	 * @param Number angle | The amount (in radians) to rotate by
	 * @return Vector4
	 */

	/**
	 * @group static get left, static get right, static get up, static get down, static get forward, static get backward, static get before, static get after
	 * Returns a new unit vector pointing in the specified direction.
	 * @return Vector4
	 */
	static get left() {
		return new Vector4(-1, 0, 0, 0);
	}
	static get right() {
		return new Vector4(1, 0, 0, 0);
	}
	static get up() {
		return new Vector4(0, -1, 0, 0);
	}
	static get down() {
		return new Vector4(0, 1, 0, 0);
	}
	static get forward() {
		return new Vector4(0, 0, 1, 0);
	}
	static get backward() {
		return new Vector4(0, 0, -1, 0);
	}
	static get before() {
		return new Vector4(0, 0, 0, -1);
	}
	static get after() {
		return new Vector4(0, 0, 0, 1);
	}
	/**
	 * Returns a new vector with all components equal to 0.
	 * @return Vector4
	 */
	static get origin() {
		return new Vector4(0, 0, 0, 0);
	}
	/**
	 * Creates a vector with a specified x component and a y, z, and w component of 0.
	 * @param Number x | The x coordinate
	 * @return Vector4
	 */
	static x(x) {
		return new Vector4(x, 0, 0, 0);
	}
	/**
	 * Creates a vector with a specified y component and an x, z, and w component of 0.
	 * @param Number y | The y coordinate
	 * @return Vector4
	 */
	static y(y) {
		return new Vector4(0, y, 0, 0);
	}
	/**
	 * Creates a vector with a specified z component and an x, z, and w component of 0.
	 * @param Number z | The z coordinate
	 * @return Vector4
	 */
	static z(z) {
		return new Vector4(0, 0, z, 0);
	}
	/**
	 * Creates a vector with a specified w component and an x, y, and z component of 0.
	 * @param Number w | The w coordinate
	 * @return Vector4
	 */
	static w(w) {
		return new Vector4(0, 0, 0, w);
	}
}

//isNaN
(function () {
	const nN = window.isNaN.bind(window);
	window.isNaN = function (n) {
		if (n instanceof Vector) {
			if (n instanceof Vector2) return nN(n.x) || nN(n.y);
			if (n instanceof Vector3) return nN(n.x) || nN(n.y) || nN(n.z);
			if (n instanceof Vector4) return nN(n.x) || nN(n.y) || nN(n.z) || nN(n.w);
		}
		return nN(n);
	}
})();


(function () {
	// angles for Vector3 and Vector4

	const combinations = [
		["x", "y"],
		["x", "z"],
		["x", "w"],
		["y", "z"],
		["y", "w"],
		["z", "w"]
	];

	function proto(obj, name, value) {
		Object.defineProperty(obj, name, {
			value,
			enumerable: false
		});
	}
	function protoGetSet(obj, name, get, set) {
		Object.defineProperty(obj, name, {
			get,
			set,
			enumerable: false,
		});
	}

	for (let i = 0; i < combinations.length; i++) {
		const [x, y] = combinations[i];
		const XY = x.toUpperCase() + y.toUpperCase();

		function rotateXY(angle) {
			const c = Math.cos(angle);
			const s = Math.sin(angle);
			const t_x = this[x] * c - this[y] * s;
			const t_y = this[x] * s + this[y] * c;
			this[x] = t_x;
			this[y] = t_y;
			return this;
		}

		const rotateXYname = `rotate${XY}`;
		const rotatedXYname = `rotated${XY}`;
		const angleXYname = `angle${XY}`;

		function rotatedXY(angle) {
			return this.get()[rotateXYname](angle);
		}

		function getAngleXY() {
			return Math.atan2(this[y], this[x]);
		}

		function setAngleXY(angle) {
			const M = Math.sqrt(this[x] ** 2 + this[y] ** 2);
			this[x] = Math.cos(angle) * M;
			this[y] = Math.sin(angle) * M;
		}

		proto(Vector4.prototype, rotateXYname, rotateXY);
		proto(Vector4.prototype, rotatedXYname, rotatedXY);
		protoGetSet(Vector4.prototype, angleXYname, getAngleXY, setAngleXY);

		if (y !== "w") {
			proto(Vector3.prototype, rotateXYname, rotateXY);
			proto(Vector3.prototype, rotatedXYname, rotatedXY);
			protoGetSet(Vector3.prototype, angleXYname, getAngleXY, setAngleXY);
		}
	}
})();

/**
 * @3d VectorN = Vector2 -> Vector3
 */
Object.assign(Vector, [,, Vector2, Vector3, Vector4]);