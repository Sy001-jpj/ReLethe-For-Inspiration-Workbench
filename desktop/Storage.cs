using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Text.RegularExpressions;

namespace ReLethe
{
    // A location is committed only after a complete, closed profile was copied.
    // Keep the original for recovery. Never merge two independent profiles.
    internal sealed class DeskStorage
    {
        private readonly string local, pointer, request, owner;
        private readonly Action<string> createPrivate;
        private const string Stamp = ".relethe-owner";
        public string Root { get; private set; }
        public string Warning { get; private set; }
        public string Pending => File.Exists(request) ? File.ReadAllText(request) : "";
        internal static void Publish(string temp, string target)
        {
            if (File.Exists(target)) File.Replace(temp,target,null);
            else File.Move(temp,target);
        }
        private static void Write(string path,string value)
        {
            var temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
            try { File.WriteAllText(temp,value); Publish(temp,path); }
            finally { if (File.Exists(temp)) File.Delete(temp); }
        }
        internal static void Plain(string path)
        {
            if ((File.GetAttributes(path) & FileAttributes.ReparsePoint)!=0)
                throw new IOException("不支持链接目录或文件。");
        }
        private static bool Within(string child,string parent)
        {
            return (Path.GetFullPath(child)+Path.DirectorySeparatorChar).StartsWith(
                Path.GetFullPath(parent)+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase);
        }
        private void CheckTarget(string target)
        {
            if (string.IsNullOrWhiteSpace(target) || !Path.IsPathRooted(target) ||
                Path.GetFileName(target)!="ReLetheData" || Within(target,Root) || Within(target,local) ||
                Directory.Exists(target) || File.Exists(target))
                throw new IOException("请另选位置。目标目录不能已存在或位于当前数据目录内。");
            string parent=Path.GetDirectoryName(target);
            if (!Directory.Exists(parent)) throw new DirectoryNotFoundException();
            Plain(parent);
        }
        public void Unschedule() { File.Delete(request); }
        public void Schedule(string target)
        {
            CheckTarget(target);
            Write(request,target);
        }
        private static void Copy(string source,string target)
        {
            Plain(source);
            if (Directory.Exists(source))
            {
                Directory.CreateDirectory(target);
                foreach (var item in Directory.EnumerateFileSystemEntries(source))
                    Copy(item,Path.Combine(target,Path.GetFileName(item)));
                return;
            }
            // Refuse files held open for writing by a still-running WebView process.
            using (var input = File.Open(source,FileMode.Open,FileAccess.Read,FileShare.Read))
            using (var output = File.Open(target,FileMode.CreateNew,FileAccess.Write,FileShare.None))
            {
                input.CopyTo(output);
                output.Flush();
                if (input.Length!=output.Length) throw new IOException("复制校验失败。");
            }
        }
        private void MoveTo(string target)
        {
            CheckTarget(target);
            var temp=target+"."+Guid.NewGuid().ToString("N")+".partial";
            createPrivate(temp);
            try
            {
                foreach (var item in Directory.GetFileSystemEntries(Root))
                {
                    string name=Path.GetFileName(item);
                    if (name=="WebView2" || name=="Backups" || name=="launch-size.txt" || name=="widget-position.txt")
                        Copy(item,Path.Combine(temp,name));
                }
                File.WriteAllText(Path.Combine(temp,Stamp),owner);
                Directory.Move(temp,target);
                Write(pointer,target);
                Root=target;
            }
            finally { if (Directory.Exists(temp)) Directory.Delete(temp,true); }
        }
        public DeskStorage(string fallback,string preferred,string user,Action<string> create)
        {
            Root=local=fallback; owner=user; createPrivate=create;
            Directory.CreateDirectory(local);
            pointer=Path.Combine(local,"data-location.txt");
            request=Path.Combine(local,"data-next.txt");
            bool pinned=File.Exists(pointer);
            if (pinned)
            {
                string path=File.ReadAllText(pointer);
                if (path!=local)
                {
                    if (!Path.IsPathRooted(path) || !Directory.Exists(path) ||
                        !File.Exists(Path.Combine(path,Stamp)) || File.ReadAllText(Path.Combine(path,Stamp))!=user)
                        throw new IOException("无法访问原工作台，请连接原磁盘后重新打开。未切换到空工作台。\nReconnect your data drive.\n"+path);
                    Plain(path);
                    Root=path;
                }
            }
            if (File.Exists(request))
            {
                try { if (Pending!=Root) MoveTo(Pending); }
                catch (Exception ex) { Warning="未更改目录，仍使用原工作台。Folder unchanged.\n"+ex.Message; }
                if (Warning==null) File.Delete(request);
            }
            else if (!pinned && !string.IsNullOrEmpty(preferred))
            {
                try { MoveTo(preferred); }
                catch (Exception ex)
                {
                    Warning="D 盘目录已存在或无法迁移，继续使用原目录。Using the original folder.\n"+ex.Message;
                    Write(pointer,local);
                }
            }
        }
    }

    internal sealed class VaultFiles
    {
        private readonly string dir;
        private static readonly Regex Allowed=new Regex(@"\A(?:auto-[0-9]{4}-[0-9]{2}-[0-9]{2}|before-[0-9]{13}-[a-f0-9]{32})\.json\z");
        private StreamWriter output;
        private StreamReader input;
        private string current,temp;
        private readonly UTF8Encoding encoding=new UTF8Encoding(false,true);
        public VaultFiles(string root) { dir=Path.Combine(root,"Backups"); }
        public string Folder()
        {
            Directory.CreateDirectory(dir);
            DeskStorage.Plain(dir);
            return dir;
        }
        private string Safe(string name)
        {
            if (name==null || !Allowed.IsMatch(name)) throw new InvalidDataException();
            string file=Path.Combine(Folder(),name);
            if (File.Exists(file)) DeskStorage.Plain(file);
            return file;
        }
        internal FileInfo[] Entries()
        {
            return new DirectoryInfo(Folder()).GetFiles("*.json")
                .Where(f=>Allowed.IsMatch(f.Name) && (f.Attributes & FileAttributes.ReparsePoint)==0)
                .OrderByDescending(f=>f.LastWriteTimeUtc).ThenByDescending(f=>f.Name).ToArray();
        }
        public object List()
        {
            return Entries().Take(20).Select(f=>new {name=f.Name,size=f.Length,
                time=new DateTimeOffset(f.LastWriteTimeUtc).ToUnixTimeMilliseconds()}).ToArray();
        }
        public void Cancel()
        {
            try { output?.Dispose(); } catch (IOException) { }
            input?.Dispose();
            output=null; input=null; current=null;
            try { if (temp!=null) File.Delete(temp); } catch (IOException) { } catch (UnauthorizedAccessException) { }
            temp=null;
        }
        public void Begin(string name)
        {
            Cancel();
            current=Safe(name);
            temp=current+"."+Guid.NewGuid().ToString("N")+".tmp";
            output=new StreamWriter(File.Open(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None),encoding);
        }
        public void Append(string name,string chunk)
        {
            if (output==null || current!=Safe(name) || chunk==null || chunk.Length>65536) throw new InvalidDataException();
            output.Write(chunk);
        }
        public void Commit(string name)
        {
            if (output==null || current!=Safe(name)) throw new InvalidDataException();
            output.Dispose(); output=null;
            if (new FileInfo(temp).Length==0) throw new InvalidDataException();
            DeskStorage.Publish(temp,current);
            temp=null; current=null;
            bool daily=name.StartsWith("auto-");
            foreach (var old in Entries().Where(f=>f.Name!=name && f.Name.StartsWith("auto-")==daily).Skip(daily?6:2))
                old.Delete();
        }
        public string Read(string name,bool first,out bool more)
        {
            if (first)
            {
                Cancel(); current=Safe(name);
                input=new StreamReader(current,encoding);
            }
            if (input==null || current!=Safe(name)) throw new InvalidDataException();
            char[] buf=new char[65536];
            int count=input.ReadBlock(buf,0,buf.Length-1);
            if (count>0 && char.IsHighSurrogate(buf[count-1])) buf[count++]=(char)input.Read();
            more=input.Peek()!=-1;
            if (!more) Cancel();
            return new string(buf,0,count);
        }
    }
}
