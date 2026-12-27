declare module '*?raw' {
	const text: string;
	export default text;
}
declare module '*?worker&inline' {
	const WorkerClass: new () => Worker;
	export default WorkerClass;
}
