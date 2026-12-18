import ts from 'typescript-eslint'
export default ts.config(...ts.configs.recommended,{ignores:['packages/generated.d.ts']},{rules:{'@typescript-eslint/no-explicit-any':'error'}})