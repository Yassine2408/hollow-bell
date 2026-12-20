using UnityEngine;

public sealed class Practice : MonoBehaviour
{
    public Material surface;
    public Transform target;
    public Camera follow;
    RenActor ren;
    string state;
    float elapsed, yaw, pitch=12, drawn, cooldown, enemyTime, flash;
    int combo, health, integrity;
    bool struck, queued;
    Vector3 dash;
    bool Finished => health<=0 || integrity<=0;

    void Start(){
        ren=gameObject.AddComponent<RenActor>();
        ren.Load(surface);
        Restart();
    }
    void Restart(){
        health=120; integrity=100;
        transform.SetPositionAndRotation(new Vector3(0,0,-4),Quaternion.identity);
        target.position=new Vector3(0,0,2);
        target.rotation=Quaternion.identity;
        state="idle"; elapsed=yaw=drawn=cooldown=enemyTime=flash=0;
        combo=0; queued=struck=false;
        Cursor.lockState=CursorLockMode.Locked;
    }
    void Change(string next){
        if(state==next)return;
        state=next;
        elapsed=0;
        queued=struck=false;
    }
    void Update(){
        if(Input.GetKeyDown(KeyCode.R)) Restart();
        if(Input.GetKeyDown(KeyCode.Escape)) Cursor.lockState=CursorLockMode.None;
        if(Cursor.lockState!=CursorLockMode.Locked){
            if(Input.GetMouseButtonDown(0)) Cursor.lockState=CursorLockMode.Locked;
            return;
        }
        if(Finished)return;
        float dt=Time.deltaTime;
        yaw+=Input.GetAxisRaw("Mouse X")*2.2f;
        pitch=Mathf.Clamp(pitch-Input.GetAxisRaw("Mouse Y")*2,3,45);
        var facing=Quaternion.Euler(0,yaw,0);
        var move=facing*Vector3.ClampMagnitude(new Vector3(Input.GetAxisRaw("Horizontal"),0,Input.GetAxisRaw("Vertical")),1);
        var to=target.position-transform.position;
        elapsed+=dt; drawn-=dt; cooldown-=dt; flash-=dt;
        bool attacking=state.StartsWith("l");
        if(Input.GetKeyDown(KeyCode.LeftShift) && cooldown<=0 && (!attacking||struck)){
            dash=move.sqrMagnitude>.01f?move:transform.forward;
            transform.forward=dash;
            cooldown=.55f;
            Change("dodge");
        } else if(Input.GetMouseButtonDown(0) && state!="dodge"){
            if(attacking)queued=true;
            else {combo=1;Change("l1");}
        }
        if(state=="dodge"){
            transform.position+=dash*(dt*7*Mathf.Clamp01(2-4*elapsed));
            if(elapsed>=.5f) Change("idle");
        } else if(state.StartsWith("l")){
            var c=ren.Clip(state);
            drawn=2;
            if(!struck){
                transform.forward=to.sqrMagnitude<16 && to.sqrMagnitude>.01f ? to : facing*Vector3.forward;
                if(elapsed>=c.hit){
                    struck=true;
                    if(to.magnitude<=c.reach && Vector3.Dot(transform.forward,to.normalized)>.6f){
                        integrity=Mathf.Max(0,integrity-(int)c.damage);
                        flash=.16f;
                    }
                }
            }
            if(elapsed>=c.duration){
                if(queued){combo=combo%3+1;Change("l"+combo);}
                else Change("idle");
            }
        } else if(Input.GetKey(KeyCode.Space)){
            Change("guard"); drawn=2;
            if(to.sqrMagnitude>.01f) transform.forward=to;
        } else if(move.sqrMagnitude>.01f){
            Change("run");
            transform.forward=Vector3.Slerp(transform.forward,move,1-Mathf.Exp(-20*dt));
            transform.position+=move*(5.7f*dt);
        } else Change("idle");

        var p=transform.position;
        var offset=p-target.position;
        if(offset.sqrMagnitude<.85f*.85f) p=target.position+(offset.sqrMagnitude<.001f?-transform.forward:offset.normalized)*.85f;
        transform.position=new Vector3(Mathf.Clamp(p.x,-4.7f,4.7f),0,Mathf.Clamp(p.z,-9,7));
        ren.Pose(state,elapsed,drawn>0,1-Mathf.Exp(-38*dt));

        // Telegraph a sweeping staff strike, then check range on contact.
        float distance=Vector3.Distance(target.position,transform.position);
        if(distance<2.6f || enemyTime>0) enemyTime+=dt;
        if(enemyTime>=2){
            if(distance<2.55f && integrity>0 && !(state=="dodge"&&elapsed<.3f))
                health=Mathf.Max(0,health-(state=="guard"?2:18));
            enemyTime=0;
        }
        target.rotation=Quaternion.Euler(flash>0?12:0,Mathf.SmoothStep(0,150,Mathf.InverseLerp(1.48f,2,enemyTime)),0);
    }
    void LateUpdate(){
        var look=transform.position+Vector3.up*1.27f;
        var q=Quaternion.Euler(pitch,yaw,0);
        var eye=look+q*new Vector3(.43f,0,-3.7f);
        eye.x=Mathf.Clamp(eye.x,-7.1f,7.1f);
        eye.z=Mathf.Clamp(eye.z,-13,12);
        follow.transform.SetPositionAndRotation(eye,Quaternion.LookRotation(look+q*Vector3.right*.32f-eye));
    }
    void OnGUI(){
        GUI.Box(new Rect(15,15,310,32),$"REN    {health} / 120         •         SENTINEL    {integrity} / 100");
        GUI.Box(new Rect(Screen.width/2-230,Screen.height-48,460,30),"WASD   Move     LMB   Combo     Shift   Dodge     Space   Guard     R   Reset");
        string hint=Finished?(health==0?"Defeated":"Court cleared")+"    /    R to retry":
            Cursor.lockState!=CursorLockMode.Locked?"Click to resume":enemyTime>1.35f?"Incoming sweep":"";
        if(hint!="")GUI.Box(new Rect(Screen.width/2-120,70,240,32),hint);
    }
}
