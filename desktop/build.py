"""Build a portable Windows x64 distribution and run the shared layout tests.
Run with Python 3.9+ and a .NET 8 runtime. No admin privileges are needed.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import tempfile
import urllib.request
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

here = Path(__file__).resolve().parent
root = here.parent
version = json.loads((root / 'dist/version.json').read_text(encoding='utf-8'))['version']
if not re.fullmatch(r'\d+\.\d+\.\d+', version):
    raise ValueError('Invalid version')
dotnet = os.environ.get('DOTNET_EXE', 'dotnet')
cache = Path(os.environ.get('RELETHE_NUGET', here / '.cache'))
cache.mkdir(exist_ok=True, parents=True)
output = root / 'artifacts'
output.mkdir(exist_ok=True)
deps = {
    'microsoft.net.compilers.toolset': ('4.12.0', 'fe24ef31a6ffcb7c49383d2fd362763dee291ad9b9d98cc0c19ef80203b99ebc'),
    'microsoft.netframework.referenceassemblies.net48': ('1.0.3', '8a7e348538e7eb91351696911689f49e3d4f63f8bab517432bbe159b8b1104a2'),
    'microsoft.web.webview2': ('1.0.3537.50', '5ea526bbd728adda0da4d31219267e96460494a427e4894c4e09d9f320f4b9aa'),
}

def package(work, name):
    ver, digest = deps[name]
    path = cache / f'{name}-{ver}.nupkg'
    if not path.exists():
        url = f'https://api.nuget.org/v3-flatcontainer/{name}/{ver}/{name}.{ver}.nupkg'
        with urllib.request.urlopen(url, timeout=120) as res:
            data = res.read()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f'Download verification failed for {name}')
        path.write_bytes(data)
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f'Invalid cache entry {path}')
    dest = work / name
    with ZipFile(path) as z:
        z.extractall(dest)
    return dest

def build(work):
    csc = package(work, 'microsoft.net.compilers.toolset') / 'tasks/netcore/bincore/csc.dll'
    fx = package(work, 'microsoft.netframework.referenceassemblies.net48') / 'build/.NETFramework/v4.8'
    sdk = package(work, 'microsoft.web.webview2')
    libs = sdk / 'lib/net462'
    compile_args = [dotnet, str(csc), '-nologo', '-nostdlib', '-deterministic', '-optimize+', '-warnaserror',
                    '-utf8output', '-codepage:65001']
    runtimes = subprocess.check_output([dotnet, '--list-runtimes'], text=True)
    matches = re.findall(r'Microsoft\.NETCore\.App (8\.0\.\d+) \[(.+?)\]', runtimes)
    if not matches:
        raise RuntimeError('Install .NET 8 to build and run the layout tests')
    ver, directory = matches[-1]
    core = Path(directory) / ver
    test = work / 'LayoutTests.dll'
    subprocess.run(compile_args + ['-r:' + str(core / (n+'.dll')) for n in (
        'System.Private.CoreLib','System.Runtime','System.Drawing.Primitives','System.Console','System.Private.Uri','System.Linq','System.Text.RegularExpressions','System.Collections','System.IO.FileSystem')] +
        ['-out:'+str(test), str(here/'Storage.cs'),str(here/'Layout.cs'), str(here/'StartupSize.cs'), str(here/'LayoutTests.cs')], check=True)
    shutil.copy(csc.with_suffix('.runtimeconfig.json'), test.with_suffix('.runtimeconfig.json'))
    subprocess.run([dotnet, str(test)], check=True)

    app = work / 'ReLethe'
    app.mkdir()
    # Wrap the unmodified paper-boat PNG in a Windows icon container.
    png = (root/'dist/relethe-icon.png').read_bytes()
    width, height = struct.unpack('>II', png[16:24])
    ico = work/'ReLethe.ico'
    ico.write_bytes(struct.pack('<HHHBBBBHHII', 0,1,1,width,height,0,0,1,32,len(png),22) + png)
    refs = [fx / (n+'.dll') for n in ('mscorlib','System','System.Core','System.Windows.Forms','System.Drawing','System.Web.Extensions')]
    for n in ('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll'):
        refs.append(libs/n)
        shutil.copyfile(libs/n,app/n)
    shutil.copyfile(sdk/'runtimes/win-x64/native/WebView2Loader.dll', app/'WebView2Loader.dll')
    for f in ('LICENSE.txt','NOTICE.txt'):
        shutil.copyfile(sdk/f, app/('WebView2-'+f))
    for src in ('Program.cs','app.manifest'):
        text = (here/src).read_text(encoding='utf-8').replace('1.0.1.0',version+'.0')
        (work/src).write_text(text,encoding='utf-8')
    subprocess.run(compile_args + ['-target:winexe','-platform:x64','-out:'+str(app/'ReLethe.exe'),
        '-win32manifest:'+str(work/'app.manifest'),'-win32icon:'+str(ico)]
        + ['-r:'+str(x) for x in refs] + [str(work/'Program.cs'),str(here/'CodexSize.cs'),str(here/'StartupSize.cs'),str(here/'ReplyWindow.cs'),str(here/'WidgetWindow.cs'),str(here/'Storage.cs'),str(here/'Layout.cs')],check=True)
    shutil.copyfile(here/'ReLethe.exe.config',app/'ReLethe.exe.config')
    if (here/'README.md').is_file():
        shutil.copyfile(here/'README.md',app/'README.md')
    shutil.copyfile(root/'LICENSE',app/'LICENSE')
    shutil.copytree(root/'dist',app/'dist')
    dest = output / f'ReLethe-v{version}-Windows-x64.zip'
    with ZipFile(dest,'w') as z:
        for f in sorted(app.rglob('*')):
            if f.is_file():
                if f.is_symlink() or f.name.startswith('.') or f.suffix.lower() not in {
                    '.html','.js','.css','.woff','.webp','.png','.json','.txt','.md','.dll','.config','.exe',''
                }:
                    raise ValueError(f'Unexpected application file: {f.name}')
                info = ZipInfo(f.relative_to(work).as_posix(), (2026,1,1,0,0,0))
                info.external_attr = 0o100644 << 16
                info.create_system = 3
                z.writestr(info, f.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(dest) as z:
        if z.testzip() or not z.read('ReLethe/ReLethe.exe').startswith(b'MZ'):
            raise ValueError('Invalid ZIP or executable')
    digest = hashlib.sha256(dest.read_bytes()).hexdigest()
    print(f'{digest}  {dest.name}')
    (output/(dest.name+'.sha256')).write_text(f'{digest}  {dest.name}\n',encoding='ascii')

if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        build(Path(tmp))

