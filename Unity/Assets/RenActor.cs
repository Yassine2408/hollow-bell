using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using UnityEngine;

public sealed class RenActor : MonoBehaviour
{
    [Serializable] class Part { public string name; public int parent; public float[] bind, scale; }
    [Serializable] class Surface {
        public int id, tex, side;
        public float[] pos, uv;
        public int[] idx;
        public string color;
        public float metal, rough;
    }
    [Serializable] public class Motion {
        public string key;
        public float duration, hit, reach, damage;
        public float[] data;
    }
    [Serializable] class Bake {
        public Part[] parts;
        public Surface[] meshes;
        public Motion[] clips;
        public string[] textures;
        public int[] tracks;
        public int blade, handle;
        public float scale;
    }

    Transform[] bones;
    Bake bake;
    readonly Dictionary<string,Motion> motions = new();
    readonly List<UnityEngine.Object> owned = new();
    public Motion Clip(string key) => motions[key];
    static Vector3 Point(float[] a,int i) => new(a[i],a[i+1],a[i+2]);
    static Quaternion Rotation(float[] a,int i) => new Quaternion(a[i+3],a[i+4],a[i+5],a[i+6]).normalized;

    public void Load(Material template)
    {
        var input = new MemoryStream(Resources.Load<TextAsset>("Ren").bytes);
        using (var reader = new StreamReader(new GZipStream(input,CompressionMode.Decompress)))
            bake = JsonUtility.FromJson<Bake>(reader.ReadToEnd());
        bones = new Transform[bake.parts.Length];
        for(int i=0;i<bones.Length;i++){
            var p=bake.parts[i];
            var t=bones[i]=new GameObject(p.name).transform;
            t.SetParent(p.parent<0 ? transform : bones[p.parent],false);
            t.SetLocalPositionAndRotation(Point(p.bind,0),Rotation(p.bind,0));
            t.localScale=Point(p.scale,0)*(p.parent<0 ? bake.scale : 1);
        }
        var textures=Array.ConvertAll(bake.textures,s=>{
            var tex=new Texture2D(2,2);
            if(!tex.LoadImage(Convert.FromBase64String(s),true)) throw new InvalidDataException("Ren texture");
            owned.Add(tex);
            return tex;
        });
        var cache=new Dictionary<(string,int,int,float,float),Material>();
        foreach(var s in bake.meshes){
            var mesh=new Mesh { name=bones[s.id].name };
            owned.Add(mesh);
            var vertices=new Vector3[s.pos.Length/3];
            for(int j=0;j<vertices.Length;j++) vertices[j]=Point(s.pos,j*3);
            mesh.vertices=vertices;
            mesh.triangles=s.idx;
            if(s.uv.Length==vertices.Length*2){
                var uv=new Vector2[vertices.Length];
                for(int j=0;j<uv.Length;j++) uv[j]=new Vector2(s.uv[2*j],s.uv[2*j+1]);
                mesh.uv=uv;
            }
            mesh.RecalculateNormals();
            var key=(s.color,s.tex,s.side,s.metal,s.rough);
            if(!cache.TryGetValue(key,out var mat)){
                mat=new Material(template);
                owned.Add(mat);
                ColorUtility.TryParseHtmlString(s.color,out var color);
                mat.SetColor("_BaseColor",color);
                if(s.tex>=0) mat.SetTexture("_BaseMap",textures[s.tex]);
                mat.SetFloat("_Cull",s.side==2?0:s.side==1?1:2);
                mat.SetFloat("_Metallic",s.metal);
                mat.SetFloat("_Smoothness",1-s.rough);
                cache[key]=mat;
            }
            var go=bones[s.id].gameObject;
            go.AddComponent<MeshFilter>().sharedMesh=mesh;
            go.AddComponent<MeshRenderer>().sharedMaterial=mat;
        }
        foreach(var c in bake.clips) motions.Add(c.key,c);
        bake.meshes=null;
        bake.textures=null;
        Pose("idle",0,false,1);
    }

    public void Pose(string key,float seconds,bool drawn,float blend)
    {
        var clip=motions[key];
        int stride=7*bake.tracks.Length;
        int last=clip.data.Length/stride-1;
        float u=seconds/clip.duration;
        float frame=last*((key=="idle" || key=="run")?Mathf.Repeat(u,1):Mathf.Clamp01(u));
        int a=Mathf.Min(last-1,(int)frame);
        float f=frame-a;
        for(int i=0;i<bake.tracks.Length;i++){
            Transform t=bones[bake.tracks[i]];
            int j=stride*a+i*7;
            var p=Vector3.Lerp(Point(clip.data,j),Point(clip.data,j+stride),f);
            var q=Quaternion.Slerp(Rotation(clip.data,j),Rotation(clip.data,j+stride),f);
            t.SetLocalPositionAndRotation(Vector3.Lerp(t.localPosition,p,blend),Quaternion.Slerp(t.localRotation,q,blend));
        }
        bones[bake.blade].gameObject.SetActive(drawn);
        bones[bake.handle].gameObject.SetActive(!drawn);
    }
    void OnDestroy(){ foreach(var resource in owned) Destroy(resource); }
}
