using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEditor;
using UnityEditor.SceneManagement;

public static class BuildCourt
{
    static T Save<T>(T asset,string file) where T: Object {
        string path="Assets/"+file;
        var saved=AssetDatabase.LoadAssetAtPath<T>(path);
        if(saved!=null){Object.DestroyImmediate(asset);return saved;}
        AssetDatabase.CreateAsset(asset,path);
        return asset;
    }
    static Material Paint(string name,string hex){
        ColorUtility.TryParseHtmlString("#"+hex,out var tint);
        var mat=new Material(Shader.Find("Universal Render Pipeline/Lit"));
        mat.SetColor("_BaseColor",tint);
        mat.SetFloat("_Smoothness",.28f);
        if(name=="Paper"){
            mat.EnableKeyword("_EMISSION");
            mat.SetColor("_EmissionColor",tint*.68f);
        }
        return Save(mat,name+".mat");
    }
    static void Post(Transform parent,Material mat,Vector3 p,Vector3 size){
        var part=GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        part.transform.SetParent(parent,false);
        part.transform.localPosition=p;
        part.transform.localScale=size;
        part.GetComponent<Renderer>().sharedMaterial=mat;
        if(size.y>1)part.transform.localRotation=Quaternion.Euler(0,0,90);
    }
    [MenuItem("Hollow Bell/Create practice scene")]
    public static void Create(){
        if(!Application.isBatchMode && !EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())return;
        if(AssetDatabase.LoadAssetAtPath<SceneAsset>("Assets/Practice.unity")!=null){
            EditorSceneManager.OpenScene("Assets/Practice.unity");
            return;
        }
        var data=Save(ScriptableObject.CreateInstance<UniversalRendererData>(),"CourtRenderer.asset");
        var pipeline=Save(UniversalRenderPipelineAsset.Create(data),"CourtPipeline.asset");
        GraphicsSettings.defaultRenderPipeline=pipeline;
        QualitySettings.renderPipeline=pipeline;
        var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
        var court=(GameObject)PrefabUtility.InstantiatePrefab(Resources.Load<GameObject>("Court"));
        foreach(var r in court.GetComponentsInChildren<MeshRenderer>()){
            var hex=r.name switch {
                "Ash"=>"807577","Stone"=>"665e65","Slate"=>"544f5a","Tile"=>"242839",
                "Bloom"=>"dc8496","Rose"=>"ffb1b4","Cedar"=>"46222a","Brass"=>"d7954e",
                "Paper"=>"ffb556","Bark"=>"432732",_=>"922f28"
            };
            r.sharedMaterial=Paint(r.name,hex);
            PrefabUtility.RecordPrefabInstancePropertyModifications(r);
            if(r.name=="Lacquer" && r.bounds.center.z<0) court.transform.rotation=Quaternion.Euler(0,180,0);
        }
        PrefabUtility.RecordPrefabInstancePropertyModifications(court.transform);
        var sun=new GameObject("Sunset").AddComponent<Light>();
        sun.type=LightType.Directional;
        sun.transform.rotation=Quaternion.Euler(37,-46,0);
        sun.color=new Color(1,.8f,.64f);
        sun.intensity=1.65f;
        sun.shadows=LightShadows.Soft;
        RenderSettings.sun=sun;
        RenderSettings.ambientMode=AmbientMode.Flat;
        RenderSettings.ambientLight=new Color(.56f,.55f,.7f);
        RenderSettings.fog=true;
        RenderSettings.fogDensity=.022f;
        RenderSettings.fogColor=new Color(.86f,.57f,.54f);
        var hero=new GameObject("Ren").AddComponent<Practice>();
        hero.surface=Paint("Silk","ffffff");
        hero.follow=new GameObject("Follow").AddComponent<Camera>();
        hero.follow.tag="MainCamera";
        hero.follow.clearFlags=CameraClearFlags.SolidColor;
        hero.follow.backgroundColor=RenderSettings.fogColor;
        hero.follow.nearClipPlane=.05f;
        hero.follow.fieldOfView=48;
        hero.target=new GameObject("Training sentinel").transform;
        var wood=Paint("Wood","602f29");
        var rope=Paint("Rope","d0a276");
        Post(hero.target,wood,Vector3.up*.96f,new Vector3(.42f,.96f,.42f));
        Post(hero.target,rope,Vector3.up*1.2f,new Vector3(.52f,.28f,.52f));
        Post(hero.target,wood,Vector3.up*.88f,new Vector3(.11f,2.24f,.11f));
        Post(hero.target,rope,Vector3.up*.16f,new Vector3(.84f,.16f,.84f));
        EditorSceneManager.SaveScene(scene,"Assets/Practice.unity");
        EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(scene.path,true)};
        AssetDatabase.SaveAssets();
    }
}
